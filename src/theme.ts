import type { Kind } from './data';

export const C = {
  plum: '#2B1655', plumDeep: '#1D0E3E', plumSoft: '#46297F', plumLine: '#5B3D97',
  paper: '#FAF5FF', card: '#FFFFFF', ink: '#2A1650', muted: '#6A5985', line: '#ECE2F9', tint: '#F2EAFF',
  pink: '#F0487F', pinkDeep: '#D42F68', pinkTint: '#FFE6EE',
  gold: '#FFC94A', goldDeep: '#8A5B00', goldTint: '#FFF3D1',
  violet: '#6C5CE7', violetTint: '#E7E3FF',
  blue: '#2A6FDB', blueTint: '#E1ECFD',
  green: '#1E7B4A', greenTint: '#DDF6E6',
  lilac: '#CDBBF3', white: '#FFFFFF',
};

export const F = {
  regular: 'Fredoka_400Regular', medium: 'Fredoka_500Medium',
  semi: 'Fredoka_600SemiBold', bold: 'Fredoka_700Bold',
};

export const KIND: Record<Kind, { color: string; tint: string; text: string; icon: string; label: string }> = {
  fun:    { color: C.pink,    tint: C.pinkTint,  text: C.pinkDeep, icon: 'party-popper', label: 'Fun' },
  reg:    { color: C.blue,    tint: C.blueTint,  text: C.blue,     icon: 'basket',       label: 'Regular' },
  income: { color: '#2E9E5B', tint: C.greenTint, text: C.green,    icon: 'cash',         label: 'Income' },
  save:   { color: '#E0A100', tint: C.goldTint,  text: C.goldDeep, icon: 'piggy-bank',   label: 'Savings' },
};

export const CAT_COLORS = ['#ff8a80', '#ff9f6e', '#ffd166', '#8fd694', '#6fdcd4', '#7cc4f8', '#8fa6ff', '#c3acff', '#dba3e6', '#f7a1c0'];
export const CAT_ICONS = [
  'palette', 'ticket', 'silverware-fork-knife', 'shopping', 'star', 'basket', 'bus', 'home', 'flash', 'medical-bag',
  'heart', 'gamepad-variant', 'book-open-page-variant', 'music', 'coffee', 'paw', 'gift', 'airplane', 'tshirt-crew',
  'cellphone', 'school', 'dumbbell', 'flower', 'car', 'cards-playing', 'scissors-cutting', 'needle', 'pill',
  'umbrella-beach', 'camera-outline', 'bike', 'ring', 'laptop', 'piggy-bank', 'dots-horizontal',
];
export const MAX_W = 520;
