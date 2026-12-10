import React from 'react';
import { AVATAR_PRESETS } from '../lib/presets';

interface Props {
  avatar?: string;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-sm',
  md: 'w-11 h-11 text-base',
  lg: 'w-16 h-16 text-xl',
  xl: 'w-24 h-24 text-3xl',
};

export const UserAvatar: React.FC<Props> = ({ avatar, name, size = 'md', className = '' }) => {
  const isImage = Boolean(avatar && (avatar.startsWith('data:image/') || avatar.startsWith('http')));
  const preset = AVATAR_PRESETS.find((p) => p.id === avatar) || AVATAR_PRESETS[0];

  if (isImage) {
    return (
      <img
        src={avatar}
        alt={name}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover shrink-0 shadow-sm border border-white/60 ${className}`}
      />
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} rounded-full flex items-center justify-center font-bold text-white shrink-0 shadow-sm select-none ${className}`}
      style={{ background: preset.bg }}
    >
      {name ? name.slice(0, 1).toUpperCase() : preset.emoji}
    </div>
  );
};
