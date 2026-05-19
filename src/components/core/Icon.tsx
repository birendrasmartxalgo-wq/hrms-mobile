/**
 * Icon — 45 line icons ported from design_screen/components.jsx (24px viewBox, line, currentColor).
 * Uses react-native-svg primitives. Stroke-based — fill is never set.
 */
import { memo, type ReactElement } from 'react';
import Svg, { Path, Circle, Rect, Polygon, type SvgProps } from 'react-native-svg';
import { useUnistyles } from 'react-native-unistyles';

export type IconName =
  | 'home'
  | 'clock'
  | 'chat'
  | 'calendar'
  | 'bell'
  | 'user'
  | 'settings'
  | 'plus'
  | 'check'
  | 'chevronR'
  | 'chevronL'
  | 'chevronD'
  | 'chevronU'
  | 'x'
  | 'search'
  | 'filter'
  | 'briefcase'
  | 'money'
  | 'file'
  | 'fileText'
  | 'camera'
  | 'pin'
  | 'play'
  | 'download'
  | 'upload'
  | 'eye'
  | 'edit'
  | 'trash'
  | 'arrowRight'
  | 'arrowLeft'
  | 'moreH'
  | 'moreV'
  | 'users'
  | 'target'
  | 'coffee'
  | 'logout'
  | 'sparkle'
  | 'refresh'
  | 'flag'
  | 'paperclip'
  | 'send'
  | 'lock'
  | 'mail'
  | 'phone'
  | 'map';

type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
  stroke?: number;
  style?: SvgProps['style'];
};

const PATHS: Record<IconName, ReactElement> = {
  home: <Path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1v-9z" />,
  clock: (
    <>
      <Circle cx="12" cy="12" r="9" />
      <Path d="M12 7v5l3 2" />
    </>
  ),
  chat: (
    <Path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
  ),
  calendar: (
    <>
      <Rect x="3" y="4" width="18" height="17" rx="2" />
      <Path d="M16 2v4M8 2v4M3 10h18" />
    </>
  ),
  bell: (
    <>
      <Path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <Path d="M13.7 21a2 2 0 01-3.4 0" />
    </>
  ),
  user: (
    <>
      <Circle cx="12" cy="8" r="4" />
      <Path d="M4 21a8 8 0 0116 0" />
    </>
  ),
  settings: (
    <>
      <Circle cx="12" cy="12" r="3" />
      <Path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3h.1a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8v.1a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" />
    </>
  ),
  plus: <Path d="M12 5v14M5 12h14" />,
  check: <Path d="M20 6L9 17l-5-5" />,
  chevronR: <Path d="M9 6l6 6-6 6" />,
  chevronL: <Path d="M15 18l-6-6 6-6" />,
  chevronD: <Path d="M6 9l6 6 6-6" />,
  chevronU: <Path d="M18 15l-6-6-6 6" />,
  x: <Path d="M18 6L6 18M6 6l12 12" />,
  search: (
    <>
      <Circle cx="11" cy="11" r="8" />
      <Path d="M21 21l-4.3-4.3" />
    </>
  ),
  filter: <Path d="M3 4h18l-7 9v6l-4-2v-4L3 4z" />,
  briefcase: (
    <>
      <Rect x="2" y="7" width="20" height="14" rx="2" />
      <Path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2" />
    </>
  ),
  money: (
    <>
      <Rect x="2" y="6" width="20" height="12" rx="2" />
      <Circle cx="12" cy="12" r="3" />
      <Path d="M6 10v.01M18 14v.01" />
    </>
  ),
  file: (
    <>
      <Path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
      <Path d="M14 2v6h6" />
    </>
  ),
  fileText: (
    <>
      <Path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
      <Path d="M14 2v6h6M9 13h6M9 17h6M9 9h2" />
    </>
  ),
  camera: (
    <>
      <Path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
      <Circle cx="12" cy="13" r="4" />
    </>
  ),
  pin: (
    <>
      <Path d="M12 22s-7-7.58-7-12a7 7 0 0114 0c0 4.42-7 12-7 12z" />
      <Circle cx="12" cy="10" r="2.5" />
    </>
  ),
  play: <Polygon points="6 4 20 12 6 20 6 4" />,
  download: <Path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" />,
  upload: <Path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12" />,
  eye: (
    <>
      <Path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />
      <Circle cx="12" cy="12" r="3" />
    </>
  ),
  edit: <Path d="M12 20h9M16.5 3.5a2.1 2.1 0 113 3L7 19l-4 1 1-4 12.5-12.5z" />,
  trash: (
    <Path d="M3 6h18M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" />
  ),
  arrowRight: <Path d="M5 12h14M13 5l7 7-7 7" />,
  arrowLeft: <Path d="M19 12H5M12 19l-7-7 7-7" />,
  moreH: (
    <>
      <Circle cx="5" cy="12" r="1.5" />
      <Circle cx="12" cy="12" r="1.5" />
      <Circle cx="19" cy="12" r="1.5" />
    </>
  ),
  moreV: (
    <>
      <Circle cx="12" cy="5" r="1.5" />
      <Circle cx="12" cy="12" r="1.5" />
      <Circle cx="12" cy="19" r="1.5" />
    </>
  ),
  users: (
    <>
      <Path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
      <Circle cx="9" cy="7" r="4" />
      <Path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
    </>
  ),
  target: (
    <>
      <Circle cx="12" cy="12" r="10" />
      <Circle cx="12" cy="12" r="6" />
      <Circle cx="12" cy="12" r="2" />
    </>
  ),
  coffee: (
    <>
      <Path d="M17 8h1a4 4 0 010 8h-1" />
      <Path d="M3 8h14v9a4 4 0 01-4 4H7a4 4 0 01-4-4V8z" />
      <Path d="M6 1v3M10 1v3M14 1v3" />
    </>
  ),
  logout: <Path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />,
  sparkle: <Path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z" />,
  refresh: (
    <>
      <Path d="M23 4v6h-6M1 20v-6h6" />
      <Path d="M3.5 9a9 9 0 0114.85-3.36L23 10M1 14l4.65 4.36A9 9 0 0020.5 15" />
    </>
  ),
  flag: <Path d="M4 22V4M4 4h14l-3 5 3 5H4" />,
  paperclip: (
    <Path d="M21.4 11l-9.2 9.2a6 6 0 01-8.5-8.5l9.2-9.2a4 4 0 015.7 5.7l-9.2 9.2a2 2 0 01-2.8-2.8L13.5 7" />
  ),
  send: <Path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />,
  lock: (
    <>
      <Rect x="3" y="11" width="18" height="11" rx="2" />
      <Path d="M7 11V7a5 5 0 0110 0v4" />
    </>
  ),
  mail: (
    <>
      <Rect x="2" y="4" width="20" height="16" rx="2" />
      <Path d="M22 6l-10 7L2 6" />
    </>
  ),
  phone: (
    <Path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z" />
  ),
  map: (
    <>
      <Path d="M1 6v15l7-3 8 3 7-3V3l-7 3-8-3-7 3z" />
      <Path d="M8 3v15M16 6v15" />
    </>
  ),
};

function IconBase({ name, size = 22, color, stroke = 1.7, style }: IconProps) {
  const { theme } = useUnistyles();
  const strokeColor = color ?? theme.colors.text;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={strokeColor}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
    >
      {PATHS[name]}
    </Svg>
  );
}

export const Icon = memo(IconBase);
