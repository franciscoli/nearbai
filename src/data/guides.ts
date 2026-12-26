import type { ImageSourcePropType } from 'react-native';
import type { AudioSource } from 'expo-audio';
import guidesJson from './guides.json';

export interface GuideProfile {
  id: string;
  name: string;
  secret?: boolean;
  tagline: string;
  poiLabel: string;
  routeTextQuery: string;
  avatarKey: string;
  voiceId?: string;
  thinkingPhrases?: string[];
  personaPrompt: string;
}

const DEFAULT_THINKING_PHRASES = [
  'Thinking about this place...',
  'Remembering this spot...',
  'Let me recall...',
];

export function getGuideThinkingPhrase(guide: GuideProfile): string {
  const pool =
    guide.thinkingPhrases && guide.thinkingPhrases.length > 0
      ? guide.thinkingPhrases
      : DEFAULT_THINKING_PHRASES;
  return pool[Math.floor(Math.random() * pool.length)];
}

const AVATAR_MAP: Record<string, ImageSourcePropType> = {
  'tour-guide': require('../../assets/guides/tour-guide.png'),
  'history-professor': require('../../assets/guides/history-professor.png'),
  chef: require('../../assets/guides/chef.png'),
  'disco-dancer': require('../../assets/guides/disco-dancer.png'),
  artist: require('../../assets/guides/artist.png'),
  owl: require('../../assets/guides/owl.png'),
  worm: require('../../assets/guides/worm.png'),
  'energy-vampire': require('../../assets/guides/energy-vampire.png'),
};

const TALK_AVATAR_MAP: Record<string, ImageSourcePropType> = {
  'tour-guide': require('../../assets/guides/tour-guide_talk.png'),
  'history-professor': require('../../assets/guides/history-professor_talk.png'),
  chef: require('../../assets/guides/chef_talk.png'),
  'disco-dancer': require('../../assets/guides/disco-dancer_talk.png'),
  artist: require('../../assets/guides/artist_talk.png'),
  owl: require('../../assets/guides/owl_talk.png'),
  worm: require('../../assets/guides/worm_talk.png'),
  'energy-vampire': require('../../assets/guides/energy-vampire_talk.png'),
};

const BACKGROUND_MAP: Record<string, ImageSourcePropType> = {
  'tour-guide': require('../../assets/cobblestone-bg.png'),
  'history-professor': require('../../assets/backgrounds/parchment-scrolls-bg.png'),
  chef: require('../../assets/backgrounds/kitchen-tile-bg.png'),
  'disco-dancer': require('../../assets/backgrounds/disco-floor-bg.png'),
  artist: require('../../assets/backgrounds/canvas-grid-bg.png'),
  owl: require('../../assets/backgrounds/owl-landscape-bg.png'),
  worm: require('../../assets/backgrounds/worm-map-bg.png'),
  'energy-vampire': require('../../assets/backgrounds/beige-office-bg.png'),
};

export interface GuideIcon {
  id: string;
  label: string;
  src: ImageSourcePropType;
}

const GUIDE_ICONS_MAP: Record<string, GuideIcon[]> = {
  'tour-guide': [
    { id: 'dom-luis', label: 'Ponte Dom Luis I', src: require('../../assets/monuments/dom-luis-bridge.png') },
    { id: 'eiffel', label: 'Eiffel Tower', src: require('../../assets/monuments/eiffel-tower.png') },
    { id: 'big-ben', label: 'Big Ben', src: require('../../assets/monuments/big-ben.png') },
    { id: 'colosseum', label: 'Colosseum', src: require('../../assets/monuments/colosseum.png') },
    { id: 'taj-mahal', label: 'Taj Mahal', src: require('../../assets/monuments/taj-mahal.png') },
  ],
  'history-professor': [
    { id: 'colosseum', label: 'Colosseum', src: require('../../assets/monuments/colosseum.png') },
    { id: 'taj-mahal', label: 'Taj Mahal', src: require('../../assets/monuments/taj-mahal.png') },
    { id: 'big-ben', label: 'Big Ben', src: require('../../assets/monuments/big-ben.png') },
    { id: 'dom-luis', label: 'Ponte Dom Luis I', src: require('../../assets/monuments/dom-luis-bridge.png') },
  ],
  chef: [
    { id: 'market', label: 'Food Market', src: require('../../assets/icons/market.png') },
    { id: 'plate', label: 'Restaurant', src: require('../../assets/icons/plate.png') },
    { id: 'croissant', label: 'Bakery', src: require('../../assets/icons/croissant.png') },
  ],
  'disco-dancer': [
    { id: 'disco', label: 'Discotheque', src: require('../../assets/icons/disco.png') },
    { id: 'cocktail', label: 'Bar', src: require('../../assets/icons/cocktail.png') },
    { id: 'coffee', label: 'Coffee Shop', src: require('../../assets/icons/coffee.png') },
  ],
  artist: [
    { id: 'frame', label: 'Art Gallery', src: require('../../assets/icons/frame.png') },
    { id: 'palette', label: 'Museum', src: require('../../assets/icons/palette.png') },
    { id: 'coffee', label: 'Coffee Shop', src: require('../../assets/icons/coffee.png') },
  ],
  owl: [
    { id: 'binoculars', label: 'Lookout', src: require('../../assets/icons/binoculars.png') },
    { id: 'mountain', label: 'Scenic View', src: require('../../assets/icons/mountain.png') },
  ],
  worm: [
    { id: 'colosseum', label: 'Colosseum', src: require('../../assets/monuments/colosseum.png') },
    { id: 'eiffel', label: 'Eiffel Tower', src: require('../../assets/monuments/eiffel-tower.png') },
    { id: 'big-ben', label: 'Big Ben', src: require('../../assets/monuments/big-ben.png') },
    { id: 'dom-luis', label: 'Dom Luis I', src: require('../../assets/monuments/dom-luis-bridge.png') },
  ],
  'energy-vampire': [
    { id: 'coffee', label: 'Coffee Shop', src: require('../../assets/icons/coffee.png') },
    { id: 'croissant', label: 'Cafe', src: require('../../assets/icons/croissant.png') },
  ],
};

interface GuideAudioSet {
  regular: AudioSource[];
  legendary?: AudioSource;
}

const INTRO_AUDIO_MAP: Record<string, GuideAudioSet> = {
  'tour-guide': {
    regular: [
      require('../../assets/guides/audio/tour-guide_0.mp3'),
      require('../../assets/guides/audio/tour-guide_1.mp3'),
      require('../../assets/guides/audio/tour-guide_2.mp3'),
    ],
    legendary: require('../../assets/guides/audio/tour-guide_l.mp3'),
  },
  'history-professor': {
    regular: [
      require('../../assets/guides/audio/history-professor_0.mp3'),
      require('../../assets/guides/audio/history-professor_1.mp3'),
      require('../../assets/guides/audio/history-professor_2.mp3'),
      require('../../assets/guides/audio/history-professor_3.mp3'),
      require('../../assets/guides/audio/history-professor_4.mp3'),
      require('../../assets/guides/audio/history-professor_5.mp3'),
    ],
    legendary: require('../../assets/guides/audio/history-professor_l.mp3'),
  },
  chef: {
    regular: [
      require('../../assets/guides/audio/chef_0.mp3'),
      require('../../assets/guides/audio/chef_1.mp3'),
      require('../../assets/guides/audio/chef_2.mp3'),
      require('../../assets/guides/audio/chef_3.mp3'),
      require('../../assets/guides/audio/chef_4.mp3'),
      require('../../assets/guides/audio/chef_5.mp3'),
    ],
    legendary: require('../../assets/guides/audio/chef_l.mp3'),
  },
  'disco-dancer': {
    regular: [
      require('../../assets/guides/audio/disco-dancer_0.mp3'),
      require('../../assets/guides/audio/disco-dancer_1.mp3'),
      require('../../assets/guides/audio/disco-dancer_2.mp3'),
      require('../../assets/guides/audio/disco-dancer_4.mp3'),
      require('../../assets/guides/audio/disco-dancer_5.mp3'),
    ],
    legendary: require('../../assets/guides/audio/disco-dancer_l.mp3'),
  },
  artist: {
    regular: [
      require('../../assets/guides/audio/artist_0.mp3'),
      require('../../assets/guides/audio/artist_1.mp3'),
      require('../../assets/guides/audio/artist_2.mp3'),
      require('../../assets/guides/audio/artist_3.mp3'),
      require('../../assets/guides/audio/artist_4.mp3'),
      require('../../assets/guides/audio/artist_5.mp3'),
    ],
    legendary: require('../../assets/guides/audio/artist_l.mp3'),
  },
  owl: {
    regular: [
      require('../../assets/guides/audio/owl_0.mp3'),
      require('../../assets/guides/audio/owl_1.mp3'),
      require('../../assets/guides/audio/owl_2.mp3'),
    ],
    legendary: require('../../assets/guides/audio/owl_l.mp3'),
  },
  worm: {
    regular: [
      require('../../assets/guides/audio/worm_0.mp3'),
      require('../../assets/guides/audio/worm_1.mp3'),
      require('../../assets/guides/audio/worm_2.mp3'),
      require('../../assets/guides/audio/worm_3.mp3'),
      require('../../assets/guides/audio/worm_4.mp3'),
    ],
    legendary: require('../../assets/guides/audio/worm_l.mp3'),
  },
  'energy-vampire': {
    regular: [
      require('../../assets/guides/audio/colin_0.mp3'),
      require('../../assets/guides/audio/colin_1.mp3'),
      require('../../assets/guides/audio/colin_2.mp3'),
      require('../../assets/guides/audio/colin_3.mp3'),
      require('../../assets/guides/audio/colin_4.mp3'),
    ],
  },
};

export const GUIDES: GuideProfile[] = guidesJson;

export function getGuideAvatar(avatarKey: string): ImageSourcePropType {
  return AVATAR_MAP[avatarKey] ?? AVATAR_MAP['tour-guide'];
}

export function getGuideTalkingAvatar(avatarKey: string): ImageSourcePropType {
  return TALK_AVATAR_MAP[avatarKey] ?? TALK_AVATAR_MAP['tour-guide'];
}

export function getGuideBackground(avatarKey: string): ImageSourcePropType {
  return BACKGROUND_MAP[avatarKey] ?? BACKGROUND_MAP['tour-guide'];
}

export function getGuideIcons(avatarKey: string): GuideIcon[] {
  return GUIDE_ICONS_MAP[avatarKey] ?? GUIDE_ICONS_MAP['tour-guide'];
}

export function getGuideIntroAudio(avatarKey: string): AudioSource | null {
  const audioSet = INTRO_AUDIO_MAP[avatarKey];
  if (!audioSet) return null;
  if (audioSet.legendary && Math.random() < 0.01) {
    return audioSet.legendary;
  }
  const idx = Math.floor(Math.random() * audioSet.regular.length);
  return audioSet.regular[idx] ?? null;
}

const GUIDE_NEARBY_TYPES_MAP: Record<string, string[]> = {
  'tour-guide': ['tourist_attraction', 'historical_landmark'],
  'history-professor': ['historical_landmark', 'monument', 'museum'],
  chef: ['restaurant'],
  'disco-dancer': ['bar', 'night_club'],
  artist: ['museum', 'art_gallery', 'cafe'],
  owl: ['park', 'tourist_attraction'],
  worm: ['tourist_attraction', 'historical_landmark', 'monument'],
  'energy-vampire': ['cafe', 'coffee_shop'],
};

export function getGuideNearbyTypes(guideId: string): string[] {
  return GUIDE_NEARBY_TYPES_MAP[guideId] ?? GUIDE_NEARBY_TYPES_MAP['tour-guide'];
}

export function getGuideById(id: string): GuideProfile {
  return GUIDES.find((g) => g.id === id) ?? GUIDES[0];
}
