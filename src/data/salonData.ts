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
    id: 'salon-stations',
    image: '/assets/aistudio/Screenshot_2026-12-22_152715_61ecc2ad.png',
    alt: 'Inside One Sixteen Hair Salon in Garrett Indiana showing black and brushed-steel styling stations, framed mirrors, and greenery along the crown molding',
    kicker: 'Garrett, Indiana · 116 N Cowen St',
    caption: 'Our modern styling stations in the heart of downtown Garrett.',
    focalPosition: 'object-[50%_38%]',
    cropBottomOverlay: true,
    editorialGrade: true,
  },
  {
    id: 'dimensional-color',
    image: heroHairEditorial,
    alt: 'Editorial portrait featuring luminous dimensional brunette and warm honey balayage waves in natural daylight',
    kicker: 'Dimensional Color · Hand-Painted Balayage',
    caption: 'Lived-in luminosity calibrated to grow out seamlessly for months.',
    focalPosition: 'object-[50%_22%]',
  },
  {
    id: 'salon-archway',
    image: '/assets/aistudio/Screenshot_2026-12-22_152655_dc03f1a4.png',
    alt: 'Spacious One Sixteen Hair Salon floor with styling chairs and signature oversized black shears mounted over the archway',
    kicker: 'Downtown Garrett · Welcoming Studio Floor',
    caption: 'An airy, unhurried salon floor designed for relaxed one-on-one visits.',
    focalPosition: 'object-[50%_26%]',
    editorialGrade: true,
  },
  {
    id: 'precision-craft',
    image: heroColorAtelier,
    alt: 'Stylist finishing a modern layered cut on a client beside sunlit salon windows',
    kicker: 'Precision Cutting · Unhurried Craft',
    caption: 'Dry-finished precision tailored to your natural movement and daily routine.',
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
    name: 'Signature Precision Cut',
    category: 'cut',
    categoryLabel: 'Cut & Styling',
    description:
      'Bespoke consultation, wet-and-dry shaping, botanical cleanse, and polished blowout finish.',
    stylistNote: 'Includes 10-minute relaxing scalp massage',
    durationMinutes: 60,
    price: 75,
  },
  {
    id: 'french-bob-sculpt',
    index: '02',
    name: 'Sculpted Bob & Restyle',
    category: 'cut',
    categoryLabel: 'Cut & Styling',
    description:
      'Transformative structural cut designed around jawline proportions and effortless air-dry texture.',
    stylistNote: 'Senior Stylist or Salon Owner',
    durationMinutes: 75,
    price: 90,
  },
  {
    id: 'editorial-blowout',
    index: '03',
    name: 'Luminous Blowout & Wave Finish',
    category: 'cut',
    categoryLabel: 'Cut & Styling',
    description:
      'Weightless volume and smooth movement finished with silk-protein heat protection.',
    stylistNote: 'Lasts 3 to 4 days with minimal touch-up',
    durationMinutes: 45,
    price: 55,
  },
  {
    id: 'dimensional-balayage',
    index: '04',
    name: 'Hand-Painted Dimensional Balayage',
    category: 'color',
    categoryLabel: 'Color & Gloss',
    description:
      'Custom open-air lightening paired with a translucent demi-permanent gloss for natural depth.',
    stylistNote: 'Includes bond-building lipid shield',
    durationMinutes: 150,
    price: 195,
  },
  {
    id: 'single-process-gloss',
    index: '05',
    name: 'Root Retouch & Mirror Gloss',
    category: 'color',
    categoryLabel: 'Color & Gloss',
    description:
      'Ammonia-free root coverage seamlessly blended into a reflective, tone-correcting length glaze.',
    stylistNote: 'Formulated with botanical camellia oil',
    durationMinutes: 90,
    price: 120,
  },
  {
    id: 'face-framing-lights',
    index: '06',
    name: 'Face-Framing Ribbon Highlights',
    category: 'color',
    categoryLabel: 'Color & Gloss',
    description:
      'Targeted micro-ribbons around the hairline and crown to brighten complexion between full sessions.',
    stylistNote: 'Includes custom toner and blowout',
    durationMinutes: 105,
    price: 145,
  },
  {
    id: 'botanical-scalp-ritual',
    index: '07',
    name: 'Botanical Cedarwood Scalp Ritual',
    category: 'treatments',
    categoryLabel: 'Treatments',
    description:
      'Gentle exfoliation, warm cedarwood and vetiver oil infusion, and steam hydration therapy.',
    stylistNote: 'Restores scalp equilibrium and natural root lift',
    durationMinutes: 60,
    price: 85,
  },
  {
    id: 'keratin-silk-infusion',
    index: '08',
    name: 'Peptide Bond & Silk Recovery',
    category: 'treatments',
    categoryLabel: 'Treatments',
    description:
      'Deep molecular repair treatment engineered to seal split cuticles and revive color-treated hair.',
    stylistNote: 'Ideal standalone ritual or color add-on',
    durationMinutes: 45,
    price: 65,
  },
];

export const STYLISTS: Stylist[] = [
  {
    id: 'any',
    name: 'Any Available Stylist',
    role: 'First Available Chair',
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
    title: 'Lived-In Dimensional Color',
    subtitle: 'Hand-Painted · Zero Harsh Lines',
    description:
      'We paint in natural daylight beside our Cowen Street windows, calibrating warmth and shadow so your color grows out softly for months without constant root upkeep.',
    image: lookbookTextureWaves,
    alt: 'Glossy dimensional chestnut waves photographed in natural window light',
    serviceId: 'dimensional-balayage',
    serviceCta: 'Book Dimensional Balayage',
    focalPosition: 'object-[50%_18%]',
  },
  {
    id: 'chapter-bob',
    number: '02',
    title: 'Precision Sculpted Silhouettes',
    subtitle: 'Dry-Refined · Effortless Movement',
    description:
      'Every cut is refined dry after styling so weight distribution, collar length, and natural fall behave predictably weeks later—even when you air-dry at home.',
    image: lookbookSculptedBob,
    alt: 'Sleek jaw-length espresso bob portrait against pale architectural plaster',
    serviceId: 'french-bob-sculpt',
    serviceCta: 'Book Sculpted Bob',
    focalPosition: 'object-[50%_20%]',
    trimFilmBorder: true,
  },
  {
    id: 'chapter-lounge',
    number: '03',
    title: 'Inside 116 N Cowen Street',
    subtitle: 'Warm Hospitality · Drying Lounge & Boutique',
    description:
      'Step off Cowen Street into a calm, neighborly space built for unhurried appointments—complete with comfortable dryer seating and curated boutique accessories.',
    image: '/assets/aistudio/Screenshot_2026-12-22_152737_fc820ddf.png',
    alt: 'One Sixteen Hair Salon drying lounge chairs and curated boutique jewelry display in Garrett Indiana',
    serviceId: 'architectural-cut',
    serviceCta: 'Reserve Your Chair',
    focalPosition: 'object-[50%_46%]',
    cropBottomOverlay: true,
    editorialGrade: true,
  },
  {
    id: 'chapter-ritual',
    number: '04',
    title: 'Botanical Scalp & Steam Therapy',
    subtitle: 'Cedarwood · Vetiver · Cold-Pressed Oils',
    description:
      'Healthy radiance begins at the scalp. Our quiet wash suite pairs micro-mist steam with cold-pressed cedarwood and vetiver oils to restore lasting softness and shine.',
    image: lookbookBotanicalRitual,
    alt: 'Amber glass botanical scalp serum bottles, tortoiseshell comb, and linen towels on travertine stone',
    serviceId: 'botanical-scalp-ritual',
    serviceCta: 'Book Scalp Ritual',
    focalPosition: 'object-center',
  },
];

export const CLIENT_TESTIMONIALS: ClientTestimonial[] = [
  {
    id: 'claire-bennett',
    clientName: 'Claire Bennett',
    role: 'Interior Designer · Garrett, IN',
    serviceReceived: 'Hand-Painted Dimensional Balayage',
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
    serviceReceived: 'Sculpted Bob & Restyle',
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
    serviceReceived: 'Botanical Cedarwood Scalp Ritual',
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
    serviceReceived: 'Signature Precision Cut & Mirror Gloss',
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
