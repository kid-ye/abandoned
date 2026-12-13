// Material Symbols Rounded icons we use. The font is requested with only these names (Google Fonts `icon_names`),
// so it stays a few KB. Add a name here before using it; <Icon name> is typed against this list.

const ICONS = [
  'account_balance', 'add', 'add_location_alt', 'arrow_back', 'bookmark', 'castle', 'check', 'chevron_left',
  'chevron_right', 'church', 'close', 'content_copy', 'contrast', 'dark_mode', 'directions', 'directions_bike',
  'directions_car', 'directions_walk', 'domain', 'edit', 'error', 'expand_less', 'expand_more', 'explore', 'factory',
  'flag', 'fork_left', 'fork_right', 'fort', 'history', 'holiday_village', 'image', 'info', 'light_mode', 'link',
  'location_on', 'map', 'menu', 'merge', 'more_horiz', 'more_vert', 'my_location', 'navigation', 'near_me',
  'open_in_new', 'photo_library', 'public', 'qr_code_2', 'radar', 'ramp_left', 'ramp_right', 'refresh', 'remove',
  'roundabout_right', 'route', 'search', 'share', 'straight', 'straighten', 'swap_vert', 'train', 'travel_explore',
  'trip_origin', 'turn_left', 'turn_right', 'turn_sharp_left', 'turn_sharp_right', 'turn_slight_left',
  'turn_slight_right', 'u_turn_left', 'undo', 'warning',
] as const;

export type IconName = (typeof ICONS)[number];

export const ICON_FONT_URL =
  'https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@20..24,400..500,0..1,0' +
  `&icon_names=${[...ICONS].sort().join(',')}&display=block`;

/** Category glyphs, in family order (Ruins, Ghost towns, Industry, Transport, Forts & military, Worship, Buildings). */
export const FAMILY_ICONS: IconName[] = ['account_balance', 'holiday_village', 'factory', 'train', 'fort', 'church', 'domain'];
