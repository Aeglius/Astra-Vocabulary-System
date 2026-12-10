#![windows_subsystem = "windows"]

use std::{
    fs::OpenOptions,
    io::Write,
    mem::size_of,
    net::TcpListener,
    os::windows::{
        io::{AsRawHandle, FromRawHandle, OwnedHandle},
        process::CommandExt,
    },
    path::{Path, PathBuf},
    process::{Child, Command},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    time::Duration,
};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
};
use windows::{
    core::{w, HSTRING},
    Win32::{
        Foundation::{GetLastError, ERROR_ALREADY_EXISTS, HANDLE, HWND},
        Graphics::Dwm::{
            DwmSetWindowAttribute, DWMWCP_ROUND, DWMWCP_ROUNDSMALL, DWMWA_BORDER_COLOR,
            DWMWA_USE_IMMERSIVE_DARK_MODE, DWMWA_WINDOW_CORNER_PREFERENCE,
        },
        System::{
            JobObjects::{
                AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation,
                SetInformationJobObject, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
                JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
            },
            Threading::CreateMutexW,
        },
        UI::{
            HiDpi::{SetProcessDpiAwarenessContext, DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2},
            Shell::ShellExecuteW,
            WindowsAndMessaging::{
                FindWindowW, IsIconic, MessageBoxW, SetForegroundWindow, ShowWindow, MB_ICONERROR,
                MB_OK, SW_RESTORE, SW_SHOWNORMAL,
            },
        },
    },
};

const CREATE_NO_WINDOW: u32 = 0x0800_0000;
const WINDOW_TITLE: &str = "Astra Vocabulary Studio";

struct AppState {
    root_dir: PathBuf,
    backend_url: String,
    pinned: AtomicBool,
    shown: AtomicBool,
    engine_child: Mutex<Option<Child>>,
    _job_handle: Option<OwnedHandle>,
}

fn resolve_root_dir() -> PathBuf {
    if let Ok(exe) = std::env::current_exe() {
        if let Some(dir) = exe.parent() {
            // If running directly out of Cargo's target\release, step up to the repository/app root
            if dir.ends_with("release") || dir.ends_with("debug") {
                if let Some(target_dir) = dir.parent() {
                    if let Some(build_dir) = target_dir.parent() {
                        if build_dir.join("wordbooks").exists() {
                            return build_dir.to_path_buf();
                        }
                        if let Some(proj_root) = build_dir.parent() {
                            if proj_root.join("wordbooks").exists() {
                                return proj_root.to_path_buf();
                            }
                        }
                    }
                }
            }
            return dir.to_path_buf();
        }
    }
    PathBuf::from(".")
}

fn log_line(root: &Path, level: &str, msg: &str) {
    let data_dir = root.join("data");
    let _ = std::fs::create_dir_all(&data_dir);
    let log_path = data_dir.join("desktop.log");
    if let Ok(meta) = std::fs::metadata(&log_path) {
        if meta.len() > 512_000 {
            let _ = std::fs::write(&log_path, "");
        }
    }
    if let Ok(mut f) = OpenOptions::new().create(true).append(true).open(&log_path) {
        let _ = writeln!(f, "[{level}] {msg}");
    }
}

fn find_free_port() -> u16 {
    for port in 18765..18795 {
        if TcpListener::bind(("127.0.0.1", port)).is_ok() {
            return port;
        }
    }
    TcpListener::bind(("127.0.0.1", 0))
        .and_then(|l| l.local_addr())
        .map(|a| a.port())
        .unwrap_or(18765)
}

fn create_kill_on_close_job() -> Option<OwnedHandle> {
    unsafe {
        let job = CreateJobObjectW(None, None).ok()?;
        let mut info = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
        info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        let ok = SetInformationJobObject(
            job,
            JobObjectExtendedLimitInformation,
            (&info as *const JOBOBJECT_EXTENDED_LIMIT_INFORMATION).cast(),
            size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
        );
        if ok.is_ok() {
            Some(OwnedHandle::from_raw_handle(job.0))
        } else {
            let _ = OwnedHandle::from_raw_handle(job.0);
            None
        }
    }
}

fn spawn_backend_engine(
    root_dir: &Path,
    port: u16,
    job: Option<&OwnedHandle>,
) -> Option<Child> {
    let frozen_engine = root_dir.join("engine").join("astra-engine.exe");
    let mut cmd = if frozen_engine.exists() {
        let mut c = Command::new(&frozen_engine);
        c.arg("--host")
            .arg("127.0.0.1")
            .arg("--port")
            .arg(port.to_string())
            .arg("--root")
            .arg(root_dir);
        c
    } else {
        // Fallback for developer mode before PyInstaller sidecar is built
        let entry_direct = root_dir.join("backend").join("engine_entry.py");
        let entry_src = root_dir.join("src").join("backend").join("engine_entry.py");
        let entry = if entry_direct.exists() {
            entry_direct
        } else if entry_src.exists() {
            entry_src
        } else {
            log_line(root_dir, "ERROR", "astra-engine.exe not found under ./engine/");
            return None;
        };
        let venv_py = root_dir.join(".venv").join("Scripts").join("python.exe");
        let py_bin = if venv_py.exists() {
            venv_py
        } else {
            PathBuf::from("python")
        };
        let mut c = Command::new(&py_bin);
        c.arg(&entry)
            .arg("--host")
            .arg("127.0.0.1")
            .arg("--port")
            .arg(port.to_string())
            .arg("--root")
            .arg(root_dir);
        c
    };

    cmd.current_dir(root_dir)
        .env("ASTRA_ROOT_DIR", root_dir)
        .creation_flags(CREATE_NO_WINDOW);

    match cmd.spawn() {
        Ok(child) => {
            if let Some(j) = job {
                unsafe {
                    let _ = AssignProcessToJobObject(
                        HANDLE(j.as_raw_handle()),
                        HANDLE(child.as_raw_handle()),
                    );
                }
            }
            log_line(
                root_dir,
                "INFO",
                &format!("Spawned local engine on 127.0.0.1:{port} (pid={})", child.id()),
            );
            Some(child)
        }
        Err(e) => {
            log_line(root_dir, "ERROR", &format!("Failed to spawn local engine: {e}"));
            None
        }
    }
}

fn apply_dwm_chrome(window: &WebviewWindow, style: &str, mode: &str) {
    let Ok(raw_hwnd) = window.hwnd() else {
        return;
    };
    let hwnd = HWND(raw_hwnd.0);
    let is_dark: i32 = if mode == "dark" || style == "cinema-monograph" { 1 } else { 0 };
    let is_sharp = matches!(
        style,
        "endfield-protocol" | "editorial" | "arch-deck" | "tokyo-tdc" | "dumbar-poster" | "cinema-monograph"
    );
    let corner_pref = if is_sharp { DWMWCP_ROUNDSMALL } else { DWMWCP_ROUND };

    // Subtle Windows 11 1px native border color matching the active design paradigm (0x00BBGGRR)
    let border_color: u32 = match (style, is_dark) {
        ("endfield-protocol", 0) => 0x0018_1514, // sharp matte charcoal hairline
        ("endfield-protocol", 1) => 0x0000_E6FF, // tactical Endfield yellow edge
        ("song-celadon", 0) => 0x00CA_CDC2,      // pale celadon ceramic rim
        ("cinema-monograph", _) => 0x002B_2D33,  // darkroom steel border
        ("livepaper-dot", 0) => 0x00C8_CBCF,     // matte ink paper hairline
        (_, 1) => 0x0033_2B26,                   // deep graphite night edge
        _ => 0x00E4_DCE0,                        // soft daylight glass hairline
    };

    unsafe {
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_USE_IMMERSIVE_DARK_MODE,
            (&is_dark as *const i32).cast(),
            4,
        );
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_WINDOW_CORNER_PREFERENCE,
            (&corner_pref as *const _ as *const i32).cast(),
            4,
        );
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_BORDER_COLOR,
            (&border_color as *const u32).cast(),
            4,
        );
    }
}

fn focus_existing_window() {
    unsafe {
        let title = HSTRING::from(WINDOW_TITLE);
        if let Ok(hwnd) = FindWindowW(None, &title) {
            if !hwnd.is_invalid() {
                if IsIconic(hwnd).as_bool() {
                    let _ = ShowWindow(hwnd, SW_RESTORE);
                } else {
                    let _ = ShowWindow(hwnd, SW_SHOWNORMAL);
                }
                let _ = SetForegroundWindow(hwnd);
            }
        }
    }
}

fn open_dir_in_explorer(dir: &Path) -> Result<(), String> {
    let _ = std::fs::create_dir_all(dir);
    let result = unsafe {
        ShellExecuteW(
            None,
            w!("open"),
            &HSTRING::from(dir.as_os_str()),
            None,
            None,
            SW_SHOWNORMAL,
        )
    };
    if (result.0 as isize) <= 32 {
        Err(format!("无法打开目录: {}", dir.display()))
    } else {
        Ok(())
    }
}

#[tauri::command]
fn get_backend_url(state: State<'_, Arc<AppState>>) -> String {
    state.backend_url.clone()
}

#[tauri::command]
fn app_ready(window: WebviewWindow, state: State<'_, Arc<AppState>>) -> Result<(), String> {
    if !state.shown.swap(true, Ordering::AcqRel) {
        let _ = window.show();
        let _ = window.set_focus();
    }
    Ok(())
}

#[tauri::command]
fn window_minimize(window: WebviewWindow) -> Result<(), String> {
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_toggle_maximize(window: WebviewWindow) -> Result<bool, String> {
    let is_max = window.is_maximized().map_err(|e| e.to_string())?;
    if is_max {
        window.unmaximize().map_err(|e| e.to_string())?;
        Ok(false)
    } else {
        window.maximize().map_err(|e| e.to_string())?;
        Ok(true)
    }
}

#[tauri::command]
fn window_is_maximized(window: WebviewWindow) -> Result<bool, String> {
    window.is_maximized().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_start_drag(window: WebviewWindow) -> Result<(), String> {
    window.start_dragging().map_err(|e| e.to_string())
}

#[tauri::command]
fn window_toggle_pin(window: WebviewWindow, state: State<'_, Arc<AppState>>) -> Result<bool, String> {
    let next = !state.pinned.load(Ordering::Acquire);
    window.set_always_on_top(next).map_err(|e| e.to_string())?;
    state.pinned.store(next, Ordering::Release);
    Ok(next)
}

#[tauri::command]
fn window_close(app: AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn set_window_theme(window: WebviewWindow, style: String, mode: String) {
    apply_dwm_chrome(&window, &style, &mode);
}

#[tauri::command]
fn open_app_folder(state: State<'_, Arc<AppState>>, target: String) -> Result<(), String> {
    let path = match target.as_str() {
        "wordbooks" => state.root_dir.join("wordbooks"),
        "data" => state.root_dir.join("data"),
        _ => state.root_dir.clone(),
    };
    open_dir_in_explorer(&path)
}

fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let show_item = MenuItem::with_id(app, "show", "显示 Astra 主窗口", true, None::<&str>)?;
    let wb_item = MenuItem::with_id(app, "wordbooks", "打开词库挂载目录 (wordbooks)", true, None::<&str>)?;
    let data_item = MenuItem::with_id(app, "data", "打开本地数据目录 (data)", true, None::<&str>)?;
    let exit_item = MenuItem::with_id(app, "exit", "安全退出 Astra", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show_item, &wb_item, &data_item, &exit_item])?;

    let mut builder = TrayIconBuilder::with_id("astra-tray")
        .tooltip("Astra Vocabulary Studio · 星穹智能英语词库")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                if let Some(w) = tray.app_handle().get_webview_window("main") {
                    let _ = w.unminimize();
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
        })
        .on_menu_event(|app, event| {
            let state = app.state::<Arc<AppState>>();
            match event.id.as_ref() {
                "show" => {
                    if let Some(w) = app.get_webview_window("main") {
                        let _ = w.unminimize();
                        let _ = w.show();
                        let _ = w.set_focus();
                    }
                }
                "wordbooks" => {
                    let _ = open_dir_in_explorer(&state.root_dir.join("wordbooks"));
                }
                "data" => {
                    let _ = open_dir_in_explorer(&state.root_dir.join("data"));
                }
                "exit" => app.exit(0),
                _ => {}
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}

fn run() -> Result<(), Box<dyn std::error::Error>> {
    unsafe {
        let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    }
    let mutex = unsafe { CreateMutexW(None, false, w!("Local\\AstraVocabulary.Desktop.v7"))? };
    let already_running = unsafe { GetLastError() } == ERROR_ALREADY_EXISTS;
    let _instance_guard = unsafe { OwnedHandle::from_raw_handle(mutex.0) };
    if already_running {
        focus_existing_window();
        return Ok(());
    }

    let root_dir = resolve_root_dir();
    let _ = std::fs::create_dir_all(root_dir.join("data").join("webview"));
    let _ = std::fs::create_dir_all(root_dir.join("wordbooks"));
    let _ = std::fs::create_dir_all(root_dir.join("audio_cache"));

    let port = find_free_port();
    let job_handle = create_kill_on_close_job();
    let child = spawn_backend_engine(&root_dir, port, job_handle.as_ref());

    let state = Arc::new(AppState {
        root_dir: root_dir.clone(),
        backend_url: format!("http://127.0.0.1:{port}"),
        pinned: AtomicBool::new(false),
        shown: AtomicBool::new(false),
        engine_child: Mutex::new(child),
        _job_handle: job_handle,
    });

    let state_setup = state.clone();
    let app = tauri::Builder::default()
        .manage(state.clone())
        .invoke_handler(tauri::generate_handler![
            get_backend_url,
            app_ready,
            window_minimize,
            window_toggle_maximize,
            window_is_maximized,
            window_start_drag,
            window_toggle_pin,
            window_close,
            set_window_theme,
            open_app_folder
        ])
        .setup(move |app| {
            let webview_data = state_setup.root_dir.join("data").join("webview");
            let main_win = WebviewWindowBuilder::new(
                app.handle(),
                "main",
                WebviewUrl::App("index.html".into()),
            )
            .title(WINDOW_TITLE)
            .data_directory(webview_data)
            .decorations(false)
            .shadow(true)
            .resizable(true)
            .inner_size(1360.0, 860.0)
            .min_inner_size(920.0, 620.0)
            .center()
            .visible(false)
            .build()?;

            apply_dwm_chrome(&main_win, "liquid-glass", "light");
            setup_tray(app.handle())?;

            // Safety fallback: ensure window becomes visible even if frontend script stalls
            let app_handle = app.handle().clone();
            let state_fallback = state_setup.clone();
            std::thread::spawn(move || {
                std::thread::sleep(Duration::from_millis(2200));
                if !state_fallback.shown.swap(true, Ordering::AcqRel) {
                    if let Some(w) = app_handle.get_webview_window("main") {
                        let _ = w.show();
                        let _ = w.set_focus();
                    }
                }
            });

            let app_close = app.handle().clone();
            main_win.on_window_event(move |ev| {
                if let WindowEvent::CloseRequested { .. } = ev {
                    app_close.exit(0);
                }
            });
            Ok(())
        })
        .build(tauri::generate_context!())?;

    app.run(move |_handle, event| {
        if let tauri::RunEvent::Exit = event {
            if let Ok(mut guard) = state.engine_child.lock() {
                if let Some(mut c) = guard.take() {
                    let _ = c.kill();
                    let _ = c.wait();
                }
            }
        }
    });

    Ok(())
}

fn main() {
    if let Err(e) = run() {
        let msg = format!("Astra Vocabulary Studio 启动失败:\n{e}");
        unsafe {
            MessageBoxW(
                None,
                &HSTRING::from(msg),
                w!("Astra Vocabulary Studio"),
                MB_OK | MB_ICONERROR,
            );
        }
    }
}
