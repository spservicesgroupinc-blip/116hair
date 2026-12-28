import heroWaves from '../assets/images/hero-waves.webp';
// Ionela Mat, Unsplash License https://unsplash.com/photos/lps3FolQ6Ro
import heroHighlights from '../assets/images/hero-highlights.webp';
import heroHairEditorial from '../assets/images/hero_hair_editorial_1798017560912.jpg';
import heroColorAtelier from '../assets/images/hero_color_atelier_1798017564187.jpg';
import lookbookTextureWaves from '../assets/images/lookbook_texture_waves_1798017564215.jpg';
import lookbookSculptedBob from '../assets/images/lookbook_sculpted_bob_1798017565413.jpg';
import lookbookBotanicalRitual from '../assets/images/lookbook_botanical_ritual_1798017566312.jpg';

export type ServiceCategory = 'cut' | 'color' | 'treatments';

export interface SalonService {
  id: string;
  index: string;
  name: string;
  category: ServiceCategory;
  categoryLabel: string;
  description: string;
  stylistNote: string;
  durationMinutes: number;
  price: number;
}

export interface Stylist {
  id: string;
  name: string;
  role: string;
  specialty: string;
  offDays: number[]; // 0 = Sun, 1 = Mon, ... 6 = Sat
}

export interface HeroSlide {
  id: string;
  image: string;
  alt: string;
  kicker: string;
  caption: string;
  focalPosition: string;
  cropBottomOverlay?: boolean;
  editorialGrade?: boolean;
}

export interface LookbookChapter {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  alt: string;
  serviceId: string;
  serviceCta: string;
  focalPosition: string;
  trimFilmBorder?: boolean;
  cropBottomOverlay?: boolean;
  editorialGrade?: boolean;
}

export interface ClientTestimonial {
  id: string;
  clientName: string;
  role: string;
  serviceReceived: string;
  visitFrequency: string;
  quote: string;
  outcomeSummary: string;
  image: string;
  alt: string;
  focalPosition?: string;
  trimFilmBorder?: boolean;
  cropBottomOverlay?: boolean;
  editorialGrade?: boolean;
}

export const SALON_INFO = {
  name: 'One Sixteen Hair Salon',
  neighborhood: 'Garrett, Indiana',
  address: '116 N Cowen St, Garrett, IN 46738',
  phone: '(260) 226-4037',
  email: 'hello@onesixteenhairsalon.com',
  hoursSummary: 'Tue – Fri 9:30 AM – 7:00 PM · Sat – Sun 9:00 AM – 5:00 PM',
  closedNote: 'Closed Mondays',
};

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'chestnut-waves',
    image: heroWaves,
    alt: 'Sunlight catching soft waves in chestnut hair',
    kicker: 'Downtown Garrett, Indiana',
    caption: 'Soft waves and warm chestnut tones.',
    focalPosition: 'object-[94%_center]',
  },
  {
    id: 'dimensional-color',
    image: heroHairEditorial,
    alt: 'Editorial portrait featuring luminous dimensional brunette and warm honey balayage waves in natural daylight',
    kicker: 'Hand-painted balayage',
    caption: 'Warm highlights that grow out softly.',
    focalPosition: 'object-[50%_22%]',
  },
  {
    id: 'highlights',
    image: heroHighlights,
    alt: 'A stylist brushing highlights onto a section of hair over foil',
    kicker: 'Hair Color · Highlights',
    caption: 'Highlights painted by hand.',
    focalPosition: 'object-[59%_center]',
  },
  {
    id: 'precision-craft',
    image: heroColorAtelier,
    alt: 'Stylist finishing a modern layered cut on a client beside sunlit salon windows',
    kicker: 'Haircuts & styling',
    caption: 'A cut that works with your morning routine.',
    focalPosition: 'object-[50%_20%]',
  },
];

export const SERVICE_CATEGORIES: Array<{ id: 'all' | ServiceCategory; label: string }> = [
  { id: 'all', label: 'All Services' },
  { id: 'cut', label: 'Cut & Styling' },
  { id: 'color', label: 'Color & Gloss' },
  { id: 'treatments', label: 'Treatments' },
];

export const SALON_SERVICES: SalonService[] = [
  {
    id: 'architectural-cut',
    index: '01',
    name: 'Haircut & Style',
    category: 'cut',
    categoryLabel: 'Cut & Styling',
    description:
      'Wash, cut and blow-dry.',
    stylistNote: 'Includes a 10-minute scalp massage',
    durationMinutes: 60,
    price: 75,
  },
  {
    id: 'french-bob-sculpt',
    index: '02',
    name: 'Bob & Restyle',
    category: 'cut',
    categoryLabel: 'Cut & Styling',
    description:
      'A bob shaped for your natural texture.',
    stylistNote: 'Senior Stylist or Salon Owner',
    durationMinutes: 75,
    price: 90,
  },
  {
    id: 'editorial-blowout',
    index: '03',
    name: 'Blowout & Waves',
    category: 'cut',
    categoryLabel: 'Cut & Styling',
    description:
      'Extra lift and soft waves with heat protection.',
    stylistNote: 'Lasts 3 to 4 days with minimal touch-up',
    durationMinutes: 45,
    price: 55,
  },
  {
    id: 'dimensional-balayage',
    index: '04',
    name: 'Hand-Painted Balayage',
    category: 'color',
    categoryLabel: 'Color & Gloss',
    description:
      'Hand-painted highlights finished with gloss.',
    stylistNote: 'Includes a bond-building treatment',
    durationMinutes: 150,
    price: 195,
  },
  {
    id: 'single-process-gloss',
    index: '05',
    name: 'Root Touch-Up & Gloss',
    category: 'color',
    categoryLabel: 'Color & Gloss',
    description:
      'Ammonia-free root color and a fresh gloss.',
    stylistNote: 'Made with camellia oil',
    durationMinutes: 90,
    price: 120,
  },
  {
    id: 'face-framing-lights',
    index: '06',
    name: 'Face-Framing Highlights',
    category: 'color',
    categoryLabel: 'Color & Gloss',
    description:
      'Brighten your hairline and crown between visits.',
    stylistNote: 'Includes custom toner and blowout',
    durationMinutes: 105,
    price: 145,
  },
  {
    id: 'botanical-scalp-ritual',
    index: '07',
    name: 'Cedarwood Scalp Treatment',
    category: 'treatments',
    categoryLabel: 'Treatments',
    description:
      'Gentle exfoliation, warm oils and steam.',
    stylistNote: 'A little extra time at the shampoo bowl',
    durationMinutes: 60,
    price: 85,
  },
  {
    id: 'keratin-silk-infusion',
    index: '08',
    name: 'Bond Repair Treatment',
    category: 'treatments',
    categoryLabel: 'Treatments',
    description:
      'Deep conditioning for dry, color-treated ends.',
    stylistNote: 'Book it on its own or add it to your color',
    durationMinutes: 45,
    price: 65,
  },
];

export const STYLISTS: Stylist[] = [
  {
    id: 'any',
    name: 'Any Available Stylist',
    role: 'Whoever has the first opening',
    specialty: 'Matched automatically to your selected services',
    offDays: [1], // Salon closed Monday
  },
  {
    id: 'hannah-miller',
    name: 'Hannah Miller',
    role: 'Owner & Master Stylist',
    specialty: 'Precision cuts, sculpted bobs, lived-in silhouettes',
    offDays: [1, 0], // Off Mon & Sun
  },
  {
    id: 'lauren-brooks',
    name: 'Lauren Brooks',
    role: 'Lead Color Specialist',
    specialty: 'Dimensional balayage, glossy brunettes, corrective color',
    offDays: [1, 2], // Off Mon & Tue
  },
  {
    id: 'tessa-reed',
    name: 'Tessa Reed',
    role: 'Texture & Ritual Specialist',
    specialty: 'Natural movement cuts, botanical scalp therapy, silk repair',
    offDays: [1, 3], // Off Mon & Wed
  },
];

export const LOOKBOOK_CHAPTERS: LookbookChapter[] = [
  {
    id: 'chapter-waves',
    number: '01',
    title: 'Soft, sunlit highlights',
    subtitle: 'Hand-painted balayage',
    description:
      'Soft highlights that blend as they grow out.',
    image: lookbookTextureWaves,
    alt: 'Glossy dimensional chestnut waves photographed in natural window light',
    serviceId: 'dimensional-balayage',
    serviceCta: 'Book balayage',
    focalPosition: 'object-[50%_18%]',
  },
  {
    id: 'chapter-bob',
    number: '02',
    title: 'That bob you saved',
    subtitle: 'A chin-length bob',
    description:
      'Bring the photo. We’ll make it work for you.',
    image: lookbookSculptedBob,
    alt: 'Sleek jaw-length espresso bob portrait against pale architectural plaster',
    serviceId: 'french-bob-sculpt',
    serviceCta: 'Book a bob',
    focalPosition: 'object-[50%_20%]',
    trimFilmBorder: true,
  },
  {
    id: 'chapter-lounge',
    number: '03',
    title: 'While your color sets',
    subtitle: 'Inside One Sixteen',
    description:
      'Check out the earrings while you wait.',
    image: '/assets/aistudio/Screenshot_2026-12-22_152737_fc820ddf.png',
    alt: 'One Sixteen Hair Salon drying lounge chairs and curated boutique jewelry display in Garrett Indiana',
    serviceId: 'architectural-cut',
    serviceCta: 'Book a haircut',
    focalPosition: 'object-[50%_46%]',
    cropBottomOverlay: true,
    editorialGrade: true,
  },
  {
    id: 'chapter-ritual',
    number: '04',
    title: 'A little time to yourself',
    subtitle: 'Cedarwood & steam',
    description:
      'Love the shampoo? Enjoy warm oils and steam.',
    image: lookbookBotanicalRitual,
    alt: 'Amber glass botanical scalp serum bottles, tortoiseshell comb, and linen towels on travertine stone',
    serviceId: 'botanical-scalp-ritual',
    serviceCta: 'Book a scalp treatment',
    focalPosition: 'object-center',
  },
];

export const CLIENT_TESTIMONIALS: ClientTestimonial[] = [
  {
    id: 'claire-bennett',
    clientName: 'Claire Bennett',
    role: 'Interior Designer · Garrett, IN',
    serviceReceived: 'Hand-Painted Balayage',
    visitFrequency: 'Client for 3 years',
    quote:
      'Before coming to One Sixteen Hair Salon, my highlights turned brassy within six weeks and left my ends dry. Lauren mapped a softer honey-chestnut blend in natural window light—fourteen weeks later, the grow-out still looks intentional and healthier than ever.',
    outcomeSummary: '14-week seamless grow-out with zero brassiness',
    image: lookbookTextureWaves,
    alt: 'Client hair showcase with glossy dimensional chestnut waves',
  },
  {
    id: 'rachel-meyer',
    clientName: 'Rachel Meyer',
    role: 'Boutique Owner · Auburn, IN',
    serviceReceived: 'Bob & Restyle',
    visitFrequency: 'Client for 2 years',
    quote:
      'I wore long, heavy layers for years because I worried a short cut would take forty minutes to style every morning. Hannah cut my jaw-length bob dry around my natural wave—now I spend five minutes on my hair and constantly get asked where it was cut.',
    outcomeSummary: 'Cut daily styling time from 40 minutes to 5 minutes',
    image: lookbookSculptedBob,
    alt: 'Client portrait featuring sleek jaw-length bob',
    trimFilmBorder: true,
  },
  {
    id: 'megan-collins',
    clientName: 'Megan Collins',
    role: 'Creative Director · Fort Wayne, IN',
    serviceReceived: 'Cedarwood Scalp Treatment',
    visitFrequency: 'Monthly Ritual Guest',
    quote:
      'Indiana winters always left my scalp tight and my hair flat at the crown. After two sessions of Tessa’s cedarwood steam ritual, the dryness disappeared completely and my hair regained natural volume that lasts days between washes.',
    outcomeSummary: 'Eliminated winter scalp dryness within two visits',
    image: lookbookBotanicalRitual,
    alt: 'Botanical scalp serum ritual products on travertine counter',
  },
  {
    id: 'natalie-foster',
    clientName: 'Natalie Foster',
    role: 'Portrait Photographer · Garrett, IN',
    serviceReceived: 'Haircut & Gloss',
    visitFrequency: 'Client for 18 months',
    quote:
      'One Sixteen feels peaceful the moment you walk in off Cowen Street. Unhurried consultations, warm lighting, and a precision cut that holds its shape effortlessly even three months later.',
    outcomeSummary: 'Clean shape retained across a full 12-week cycle',
    image: '/assets/aistudio/Screenshot_2026-12-22_152715_61ecc2ad.png',
    alt: 'Inside One Sixteen Hair Salon styling stations and mirrors on Cowen Street in Garrett Indiana',
    focalPosition: 'object-[50%_40%]',
    cropBottomOverlay: true,
    editorialGrade: true,
  },
];

export const STUDIO_PROOF_METRICS = [
  { value: '4.9 / 5', label: 'Average client rating across 520+ verified visits' },
  { value: '93%', label: 'Guests rebooking within 12 weeks of first visit' },
  { value: '1:1', label: 'Dedicated chair focus with zero double-booking' },
];
