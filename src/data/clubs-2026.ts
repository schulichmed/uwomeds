/**
 * This year's clubs (2026/27) and their types, from the Community Relations Director's list
 * (Noor, 2026-12-21). Club names and types are public; no exec details here.
 * Migration 20261221000004_club_list_2026.sql loads it into the beta: it renames matched clubs
 * to these names, sets their type, adds the new ones and archives every club not listed.
 * `isNew`: not on the old site, so it gets a new address.
 */
import type { ClubCategory } from './club-categories';

export interface ClubListEntry { slug: string; name: string; type: ClubCategory; isNew: boolean }

export const CLUB_LIST_2026: readonly ClubListEntry[] = [
  {
    slug: "anesthesiology-interest-group",
    name: "Anesthesiology Interest Group",
    type: "specialty",
    isNew: false
  },
  {
    slug: "cardiology-and-cardiac-surgery-interest-group",
    name: "Cardiology and Cardiac Surgery Interest Group",
    type: "specialty",
    isNew: false
  },
  {
    slug: "dermatology-interest-group",
    name: "Dermatology Interest Group",
    type: "specialty",
    isNew: false
  },
  {
    slug: "western-emergency-medicine-interest-group",
    name: "Western Emergency Medicine Interest Group (WEMIG)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "point-of-care-ultrasound-pocus-interest-group-london",
    name: "London POCUS",
    type: "specialty",
    isNew: false
  },
  {
    slug: "windsor-pocus-interest-group",
    name: "Windsor POCUS Interest Group",
    type: "specialty",
    isNew: false
  },
  {
    slug: "schulich-emergency-medicine-journal-club",
    name: "Emergency Medicine Journal Club",
    type: "specialty",
    isNew: false
  },
  {
    slug: "family-medicine-interest-group",
    name: "Family Medicine Interest Group (FMIG)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "geriatrics-interest-group",
    name: "Geriatrics Interest Group (GIG)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "internal-medicine-interest-group",
    name: "Internal Medicine Interest Group (IMIG)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "schulich-lifestyle-medicine-interest-group",
    name: "Schulich Lifestyle Medicine Interest Group (LMIG)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "schulich-medical-genetics-interest-group",
    name: "Medical Genetics Interest Group",
    type: "specialty",
    isNew: false
  },
  {
    slug: "neurology-neuroscience-interest-group",
    name: "Neurology and Neurosurgery Interest Group",
    type: "specialty",
    isNew: false
  },
  {
    slug: "oncology-interest-group",
    name: "Oncology Interest Group (OIG)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "ophthalmology-interest-group-oig",
    name: "Ophthalmology Interest Group (OIG)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "paediatrics-interest-group",
    name: "Paediatrics Interest Group (PIG)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "pathology-and-laboratory-medicine-interest-group",
    name: "Pathology and Laboratory Medicine Interest Group",
    type: "specialty",
    isNew: false
  },
  {
    slug: "psychiatry-interest-group",
    name: "Psychiatry Interest Group",
    type: "specialty",
    isNew: false
  },
  {
    slug: "radiology-interest-group",
    name: "Radiology Interest Group",
    type: "specialty",
    isNew: false
  },
  {
    slug: "rural-medicine-interest-group",
    name: "Rural Medicine Outreach Club (RMOC)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "sports-rehabilitative-medicine-interest-group",
    name: "Sports and Rehabilitation Medicine Interest Group",
    type: "specialty",
    isNew: false
  },
  {
    slug: "general-surgery-interest-group-gsig",
    name: "General Surgery Interest Group (GSIG)",
    type: "specialty",
    isNew: true
  },
  {
    slug: "surgery-interest-group",
    name: "Surgery Interest Group (SIG)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "vascular-surgery-interest-group-vsig",
    name: "Vascular Surgery Interest Group (VSIG)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "womens-health-interest-group",
    name: "Women's Health Interest Group (WHIG)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "paediatric-hematology-oncology-interest-group",
    name: "Paediatric Hematology-Oncology Interest Group",
    type: "specialty",
    isNew: false
  },
  {
    slug: "clinical-immunology-and-allergy-interest-group",
    name: "Clinical Immunology and Allergy Interest Group",
    type: "specialty",
    isNew: false
  },
  {
    slug: "nuclear-medicine-interest-group",
    name: "Nuclear Medicine Interest Group",
    type: "specialty",
    isNew: false
  },
  {
    slug: "western-radiation-oncology-interest-group-wroig",
    name: "Western Radiation Oncology Interest Group (WROIG)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "schulich-ent-interest-group",
    name: "Schulich ENT Interest Group",
    type: "specialty",
    isNew: false
  },
  {
    slug: "schulich-clinician-scientist-consortium-scsc",
    name: "Schulich Clinician Scientist Consortium (SCSC)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "foundation-for-ocular-research-surgical-eye-expeditions-forsee-schulich-chapter",
    name: "Foundation for Ocular Research & Surgical Eye Expeditions (FORSEE)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "infectious-disease-interest-group-idig",
    name: "Infectious Disease Interest Group (IDIG)",
    type: "specialty",
    isNew: false
  },
  {
    slug: "extreme-environments-medicine-club-eemc",
    name: "Austere/Wilderness in Medicine Interest Group",
    type: "specialty",
    isNew: false
  },
  {
    slug: "schulich-critical-care-interest-group-ccig",
    name: "Schulich Critical Care Interest Group (CCIG)",
    type: "specialty",
    isNew: true
  },
  {
    slug: "schulich-plastics-surgery-interest-group",
    name: "Schulich Plastics Surgery Interest Group",
    type: "specialty",
    isNew: true
  },
  {
    slug: "rare-disease-interest-group-raredig",
    name: "Rare Disease Interest Group (RareDIG)",
    type: "specialty",
    isNew: true
  },
  {
    slug: "anatvengers",
    name: "Anatvengers",
    type: "teaching",
    isNew: false
  },
  {
    slug: "schulich-accessible-medical-interviews",
    name: "Schulich Accessible Medical Interviews (SAMI)",
    type: "teaching",
    isNew: false
  },
  {
    slug: "windsor-clinical-skills-club",
    name: "Windsor Clinical Skills Club",
    type: "teaching",
    isNew: false
  },
  {
    slug: "global-health-committee",
    name: "Global Health Committee",
    type: "teaching",
    isNew: false
  },
  {
    slug: "ipeic",
    name: "Interprofessional Education and Integration Club (IPEIC)",
    type: "teaching",
    isNew: false
  },
  {
    slug: "schulich-osler-sociey",
    name: "Schulich Osler Sociey",
    type: "teaching",
    isNew: false
  },
  {
    slug: "schulich-peer-support-program-spsp",
    name: "Schulich Peer Support Program (SPSP)",
    type: "teaching",
    isNew: false
  },
  {
    slug: "schulich-reviews",
    name: "Schulich Reviews",
    type: "teaching",
    isNew: false
  },
  {
    slug: "surgically-oriented-anatomy-prosectors-club",
    name: "Surgically Oriented Anatomy Prosectors (SOAP)",
    type: "teaching",
    isNew: false
  },
  {
    slug: "teaching-in-medicine",
    name: "Teaching in Medicine",
    type: "teaching",
    isNew: false
  },
  {
    slug: "schulich-access",
    name: "Admissions Counselling and Coaching for Equitable Student Success (A.C.C.E.S.S. Inc. / Schulich ACCESS)",
    type: "teaching",
    isNew: false
  },
  {
    slug: "windsor-anatomy-mentors-wam",
    name: "Windsor Anatomy Mentors (WAM)",
    type: "teaching",
    isNew: false
  },
  {
    slug: "surgical-knowledge-and-readiness-program",
    name: "Surgical Knowledge and Readiness Program",
    type: "teaching",
    isNew: true
  },
  {
    slug: "business-in-medicine-club",
    name: "Business in Medicine",
    type: "teaching",
    isNew: false
  },
  {
    slug: "schulich-physician-finance-society",
    name: "Schulich Physician Finance Society",
    type: "teaching",
    isNew: true
  },
  {
    slug: "free-open-source-medicine-club",
    name: "Open-Source Medicine Club (OSM)",
    type: "outreach",
    isNew: false
  },
  {
    slug: "glamour-gals-schulich-windsor",
    name: "Glamour Gals Schulich Windsor",
    type: "outreach",
    isNew: false
  },
  {
    slug: "glamour-gals-london",
    name: "GlamourGals London",
    type: "outreach",
    isNew: false
  },
  {
    slug: "health-podcast",
    name: "HashtagHealth Podcast",
    type: "outreach",
    isNew: false
  },
  {
    slug: "homelessness-advocacy-club",
    name: "Homelessness Advocacy Club (HAC)",
    type: "outreach",
    isNew: false
  },
  {
    slug: "inclusive-communities-canada-iccan-schulich-chapter",
    name: "Inclusive Communities Canada (ICCAN) Schulich",
    type: "outreach",
    isNew: false
  },
  {
    slug: "medreach",
    name: "Schulich MedReach",
    type: "outreach",
    isNew: false
  },
  {
    slug: "neuroscience-community-outreach-group-ncog",
    name: "Neuroscience Cognitive Outreach Group (NCOG)",
    type: "outreach",
    isNew: false
  },
  {
    slug: "open-meds-ally-group",
    name: "Schulich OpenMeds (LGBTQ+)",
    type: "outreach",
    isNew: false
  },
  {
    slug: "teddy-bear-hospital-london",
    name: "Teddy Bear Hospital London",
    type: "outreach",
    isNew: false
  },
  {
    slug: "teddy-bear-hospital-windsor",
    name: "Teddy Bear Hospital Windsor",
    type: "outreach",
    isNew: false
  },
  {
    slug: "uvme",
    name: "UV&Me",
    type: "outreach",
    isNew: false
  },
  {
    slug: "women-in-medicine",
    name: "Schulich Women in Medicine (WiM)",
    type: "outreach",
    isNew: false
  },
  {
    slug: "federation-of-medical-women-of-canada-fmwc-western-university-chapter",
    name: "Federation of Medical Women of Canada (FMWC) - Western University Chapter",
    type: "outreach",
    isNew: true
  },
  {
    slug: "ready-set-respond-rsr",
    name: "Ready, Set, Respond",
    type: "outreach",
    isNew: false
  },
  {
    slug: "alliance-for-accessibility-inclusivity-in-medical-education-aaime",
    name: "Alliance for Accessibility and Inclusivity in Medical Education (AAIME)",
    type: "outreach",
    isNew: false
  },
  {
    slug: "schulich-health-policy-association",
    name: "Schulich Health Policy Association (SHPA)",
    type: "outreach",
    isNew: false
  },
  {
    slug: "schulichpalooza",
    name: "Schulichpalooza",
    type: "outreach",
    isNew: true
  },
  {
    slug: "menstrual-health-outreach-initiative",
    name: "Menstrual Health Outreach Initiative",
    type: "outreach",
    isNew: true
  },
  {
    slug: "patient-education-initiative-windsor-essex",
    name: "Patient Education Initiative - Windsor-Essex",
    type: "outreach",
    isNew: true
  },
  {
    slug: "kids-health-shelf",
    name: "Kids Health Shelf",
    type: "outreach",
    isNew: true
  },
  {
    slug: "the-skincare-project-london-chapter",
    name: "The SkinCARE Project - London Chapter",
    type: "outreach",
    isNew: true
  },
  {
    slug: "schulich-supes",
    name: "Schulich Supes",
    type: "outreach",
    isNew: true
  },
  {
    slug: "schulich-hair-care",
    name: "Schulich Hair Care",
    type: "outreach",
    isNew: true
  },
  {
    slug: "chess-for-cognition",
    name: "Chess for Cognition",
    type: "outreach",
    isNew: true
  },
  {
    slug: "stem-cell-club",
    name: "Schulich Stem Cell Club",
    type: "outreach",
    isNew: false
  },
  {
    slug: "doxycycling-schulich-cycling-club",
    name: "Schulich Cyclists",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-shawarmas",
    name: "Schulich Shawarmas",
    type: "hobbies",
    isNew: true
  },
  {
    slug: "ai-in-medicine",
    name: "AI in Medicine",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-bakes",
    name: "Schulich Bakes",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "board-and-card-organization-of-schulich-bco",
    name: "Board and Card Organization of Schulich (BCO)",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-cheer",
    name: "Schulich Cheer",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-cliffhangers",
    name: "Schulich Cliffhangers",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "windsor-meds-climbing-club",
    name: "Windsor Climbing Club",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-dancers",
    name: "Schulich Dancers",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-e-a-r-t-h-club",
    name: "Schulich E.A.R.T.H. Club (EARTH)",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-golf-club",
    name: "Schulich Golf Club",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "intercollegiate-hockey-league-ichl",
    name: "Intercollegiate Hockey League (ICHL)",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "windsor-medical-hockey-club",
    name: "Windsor Intercollegiate Hockey League",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "smores",
    name: "Schulich Medicine Outdoor Recreation Engagement Society (SMORES)",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-mental-health-and-wellness-community",
    name: "Schulich Mental Health and Wellness Community",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "mindful-meds",
    name: "Schulich Mindful Meds",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-pacemakers",
    name: "Schulich Pacemakers",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-pickles",
    name: "Schulich Pickles",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-screens",
    name: "Schulich Screens",
    type: "hobbies",
    isNew: true
  },
  {
    slug: "rxlit-literature-prescriptions",
    name: "RxLit: Literature Prescriptions (Book Club)",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-singers",
    name: "Schulich Singers and Strings",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-ski-snowboard",
    name: "Schulich Ski & Snowboard",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-stitchers",
    name: "Schulich Stitchers",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-strength",
    name: "Schulich Strength",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-visual-artists-sva",
    name: "Schulich Visual Artists",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-munches",
    name: "Schulich Munches",
    type: "hobbies",
    isNew: true
  },
  {
    slug: "schulich-futbol-soccer-interest-group",
    name: "Schulich Futbol Interest Group",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-bell-ringers",
    name: "Schulich Bell-Ringers",
    type: "hobbies",
    isNew: true
  },
  {
    slug: "medical-etymology-club",
    name: "Medical Etymology Club",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-35mm-photography",
    name: "Schulich 35mm (Photography)",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-slice-seekers",
    name: "Schulich Slice Seekers",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "just-dance-schulich",
    name: "Just Dance Schulich",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "windsor-badminton-club",
    name: "Windsor Badminton Club",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-chess-club",
    name: "Schulich Chess Club",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "balanced-approach-to-medicine-bam",
    name: "Balanced Approach to Medicine (BAM!)",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-squash-club",
    name: "Schulich Squash Club",
    type: "hobbies",
    isNew: true
  },
  {
    slug: "schulich-triathlon-interest-group-sting",
    name: "Schulich Triathlon Interest Group (STING)",
    type: "hobbies",
    isNew: true
  },
  {
    slug: "schulich-swims",
    name: "Schulich Swims",
    type: "hobbies",
    isNew: true
  },
  {
    slug: "schulich-pilates",
    name: "Schulich Pilates",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "windsor-med-foodies",
    name: "Windsor Med Foodies",
    type: "hobbies",
    isNew: true
  },
  {
    slug: "cafe-schulich",
    name: "Cafe Schulich",
    type: "hobbies",
    isNew: false
  },
  {
    slug: "schulich-black-medical-student-association",
    name: "Schulich Black Medical Student Association (BMSA)",
    type: "cultural",
    isNew: false
  },
  {
    slug: "canadian-association-of-latin-medical-students-calms",
    name: "Canadian Association of Latin Medical Students (CALMS)",
    type: "cultural",
    isNew: false
  },
  {
    slug: "christian-medical-and-dental-association-cmda",
    name: "Christian Medical Dental Association (CMDA)",
    type: "cultural",
    isNew: false
  },
  {
    slug: "hindu-medical-association-of-schulich",
    name: "Hindu Medical & Dental Association of Schulich",
    type: "cultural",
    isNew: false
  },
  {
    slug: "iranian-medical-student-association",
    name: "Iranian Medical Student Association (IMSA)",
    type: "cultural",
    isNew: false
  },
  {
    slug: "jewish-medical-students-association-jmsa",
    name: "Jewish Medical Students Association (JMSA)",
    type: "cultural",
    isNew: false
  },
  {
    slug: "meds-en-francais",
    name: "Meds en Français",
    type: "cultural",
    isNew: false
  },
  {
    slug: "medicine-in-mandarin",
    name: "Medicine in Mandarin",
    type: "cultural",
    isNew: false
  },
  {
    slug: "muslim-medical-association-of-western-mmaw",
    name: "Muslim Medical Association of Western",
    type: "cultural",
    isNew: false
  },
  {
    slug: "schulich-sikh-medical-student-association-ssmsa",
    name: "Schulich Medicine Sikh Student Association (SMSSA)",
    type: "cultural",
    isNew: false
  },
  {
    slug: "filipino-association-of-medical-students-fams",
    name: "Filipino Association of Medical Students (FAMS)",
    type: "cultural",
    isNew: false
  },
  {
    slug: "schulich-pakistani-student-association-schulich-psa",
    name: "Schulich Pakistani Student Association (Schulich-PSA)",
    type: "cultural",
    isNew: false
  },
  {
    slug: "schulich-east-asian-association",
    name: "Schulich East Asian Medical Student Association",
    type: "cultural",
    isNew: false
  },
  {
    slug: "schulich-korean-medical-student-association-kmsa",
    name: "Schulich Korean Medical Student Association (KMSA)",
    type: "cultural",
    isNew: true
  },
  {
    slug: "schulich-south-asian-association",
    name: "Schulich South Asian Association",
    type: "cultural",
    isNew: true
  },
  {
    slug: "schulich-arabs-in-medicine-aim",
    name: "Schulich Arabs in Medicine (AIM)",
    type: "cultural",
    isNew: true
  }
];

/** Clubs on the old site that aren't on this year's list (archived on the beta). */
export const ARCHIVED_2026: readonly string[] = [
  "alternative-careers-in-medicine-acm",
  "canadian-alliance-of-medical-students-against-human-trafficking",
  "care-through-tech-london",
  "ethnodermatology-interest-group",
  "increasing-medical-students-access-to-therapy",
  "law-in-medicine",
  "clinical-skills-interest-group",
  "medical-misinformation-task-force",
  "newcomer-health-project",
  "produce-prescription",
  "psychedelics-in-medicine",
  "schulich-caffinators",
  "schulich-cooks",
  "schulich-dinner",
  "schulich-eats-and-reviews",
  "schulich-freezes",
  "schulich-grills",
  "schulich-reels",
  "schulich-seoulmates",
  "schulich-summer-surgical-program-sssp",
  "schulich-surgiaid-society",
  "schulich-windsor-tennis-club",
  "service-animals-club",
  "tamil-medical-student-association",
  "youth-action-centre-outreach-club"
];
