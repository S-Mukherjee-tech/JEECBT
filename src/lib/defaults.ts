import type {
  AccentId,
  ExamPaper,
  ExamPattern,
  MarkingScheme,
  ThemeSettings,
  WallpaperId,
} from "../types/exam";

export const WALLPAPERS: Array<{
  id: WallpaperId;
  name: string;
  url: string;
  suggestedMode: "light" | "dark";
  scrimLight: string;
  scrimDark: string;
}> = [
  {
    id: "alpine",
    name: "Alpine Dusk",
    url: "/src/assets/images/wallpaper_alpine_dusk_1798550262333.jpg",
    suggestedMode: "dark",
    scrimLight: "rgba(241, 245, 249, 0.36)",
    scrimDark: "rgba(10, 15, 26, 0.48)",
  },
  {
    id: "coastal",
    name: "Coastal Morning",
    url: "/src/assets/images/wallpaper_coastal_morning_1798550260586.jpg",
    suggestedMode: "light",
    scrimLight: "rgba(255, 255, 255, 0.25)",
    scrimDark: "rgba(15, 23, 42, 0.56)",
  },
  {
    id: "obsidian",
    name: "Obsidian Waves",
    url: "/src/assets/images/wallpaper_obsidian_waves_1798550262698.jpg",
    suggestedMode: "dark",
    scrimLight: "rgba(248, 250, 252, 0.48)",
    scrimDark: "rgba(8, 11, 18, 0.4)",
  },
  {
    id: "dunes",
    name: "Warm Dunes",
    url: "/src/assets/images/wallpaper_warm_dunes_1798550262801.jpg",
    suggestedMode: "light",
    scrimLight: "rgba(255, 252, 246, 0.24)",
    scrimDark: "rgba(18, 16, 14, 0.55)",
  },
];

export const ACCENTS: Array<{
  id: AccentId;
  name: string;
  hex: string;
  hoverHex: string;
}> = [
  { id: "blue", name: "Alpine Blue", hex: "#2563eb", hoverHex: "#1d4ed8" },
  { id: "slate", name: "Graphite", hex: "#334155", hoverHex: "#1e293b" },
  { id: "emerald", name: "Pine", hex: "#047857", hoverHex: "#065f46" },
  { id: "amber", name: "Ochre", hex: "#b45309", hoverHex: "#92400e" },
];

export const DEFAULT_THEME: ThemeSettings = {
  mode: "light",
  wallpaper: "coastal",
  accent: "blue",
  glassBlur: 24,
  soundCue: true,
};

export const PATTERN_DEFAULTS: Record<
  ExamPattern,
  {
    label: string;
    subtitle: string;
    durationMinutes: number;
    totalQuestionsSummary: string;
    markingSummary: string;
    singleCorrect: MarkingScheme;
    multipleCorrect: MarkingScheme;
    numerical: MarkingScheme;
    matrixMatch: MarkingScheme;
    paragraph: MarkingScheme;
  }
> = {
  mains: {
    label: "JEE Main",
    subtitle: "NTA Official CBT Format · 75 Questions · 3 Hours",
    durationMinutes: 180,
    totalQuestionsSummary: "25 Maths + 25 Physics + 25 Chemistry (20 MCQ + 5 Numerical each)",
    markingSummary: "+4 Correct / −1 Incorrect / 0 Unattempted",
    singleCorrect: { correct: 4, incorrect: 1, unattempted: 0 },
    multipleCorrect: { correct: 4, incorrect: 1, unattempted: 0, partialMarking: false },
    numerical: { correct: 4, incorrect: 1, unattempted: 0, numericalTolerance: 0.01 },
    matrixMatch: { correct: 4, incorrect: 1, unattempted: 0 },
    paragraph: { correct: 4, incorrect: 1, unattempted: 0 },
  },
  advanced: {
    label: "IIT JEE Advanced",
    subtitle: "TCS iON CBT Format · Variable Sections · 3 Hours",
    durationMinutes: 180,
    totalQuestionsSummary: "Variable sections per subject (Single, Multiple, Numerical, Matrix, Paragraph)",
    markingSummary: "Section-wise marking detected from PDF (supports partial marking)",
    singleCorrect: { correct: 3, incorrect: 1, unattempted: 0 },
    multipleCorrect: { correct: 4, incorrect: 2, unattempted: 0, partialMarking: true },
    numerical: { correct: 3, incorrect: 0, unattempted: 0, numericalTolerance: 0.01 },
    matrixMatch: { correct: 4, incorrect: 1, unattempted: 0 },
    paragraph: { correct: 3, incorrect: 1, unattempted: 0 },
  },
};

export const RECOMMENDED_PDF_MAX_MB = 25;
export const RECOMMENDED_PAGE_MAX = 40;
export const OPERATIONAL_PAYLOAD_TARGET_MB = 9;

// Inline SVG data URI diagrams for the interactive sample mock papers
const CIRCUIT_DIAGRAM_SVG =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 380 155" fill="none">
  <rect width="380" height="155" rx="6" fill="#ffffff" stroke="#d1d5db"/>
  <path d="M40 120 V45 H95 M155 45 H220 M280 45 H340 V120 H205 M175 120 H40" stroke="#1e293b" stroke-width="2"/>
  <polyline points="95,45 103,35 113,55 123,35 133,55 143,35 155,45" stroke="#1e293b" stroke-width="2" fill="none"/>
  <polyline points="220,45 228,35 238,55 248,35 258,55 268,35 280,45" stroke="#1e293b" stroke-width="2" fill="none"/>
  <line x1="175" y1="104" x2="175" y2="136" stroke="#1e293b" stroke-width="2"/>
  <line x1="185" y1="112" x2="185" y2="128" stroke="#1e293b" stroke-width="3.5"/>
  <line x1="195" y1="104" x2="195" y2="136" stroke="#1e293b" stroke-width="2"/>
  <line x1="205" y1="112" x2="205" y2="128" stroke="#1e293b" stroke-width="3.5"/>
  <line x1="188" y1="45" x2="188" y2="75" stroke="#1e293b" stroke-width="2"/>
  <polyline points="188,75 178,83 198,92 178,101 188,108" stroke="#1e293b" stroke-width="2" fill="none" transform="translate(0,-12) scale(1,1.1)"/>
  <circle cx="188" cy="45" r="3.5" fill="#1e293b"/>
  <text x="108" y="25" font-family="Arial" font-size="13" font-weight="bold" fill="#0f172a">R₁ = 4 Ω</text>
  <text x="233" y="25" font-family="Arial" font-size="13" font-weight="bold" fill="#0f172a">R₂ = 4 Ω</text>
  <text x="205" y="88" font-family="Arial" font-size="13" font-weight="bold" fill="#0f172a">R₃ = 6 Ω</text>
  <text x="171" y="148" font-family="Arial" font-size="13" font-weight="bold" fill="#0f172a">12 V</text>
  <text x="120" y="90" font-family="Arial" font-size="12" fill="#475569">A</text>
  <circle cx="123" cy="85" r="10" stroke="#475569" stroke-width="1.5"/>
  <line x1="40" y1="85" x2="113" y2="85" stroke="#475569" stroke-width="1" stroke-dasharray="3 3"/>
</svg>`);

const PV_DIAGRAM_SVG =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 190" fill="none">
  <rect width="360" height="190" rx="6" fill="#ffffff" stroke="#d1d5db"/>
  <line x1="58" y1="155" x2="325" y2="155" stroke="#1e293b" stroke-width="2"/>
  <line x1="58" y1="155" x2="58" y2="25" stroke="#1e293b" stroke-width="2"/>
  <polygon points="325,155 316,150 316,160" fill="#1e293b"/>
  <polygon points="58,25 53,34 63,34" fill="#1e293b"/>
  <path d="M110 55 L260 55 L260 125 L110 125 Z" fill="rgba(37,99,235,0.08)" stroke="#1d4ed8" stroke-width="2.2"/>
  <polygon points="185,55 176,50 176,60" fill="#1d4ed8"/>
  <polygon points="260,92 255,83 265,83" fill="#1d4ed8"/>
  <polygon points="185,125 194,120 194,130" fill="#1d4ed8"/>
  <polygon points="110,88 105,97 115,97" fill="#1d4ed8"/>
  <line x1="58" y1="55" x2="110" y2="55" stroke="#94a3b8" stroke-width="1.3" stroke-dasharray="4 3"/>
  <line x1="58" y1="125" x2="110" y2="125" stroke="#94a3b8" stroke-width="1.3" stroke-dasharray="4 3"/>
  <line x1="110" y1="125" x2="110" y2="155" stroke="#94a3b8" stroke-width="1.3" stroke-dasharray="4 3"/>
  <line x1="260" y1="125" x2="260" y2="155" stroke="#94a3b8" stroke-width="1.3" stroke-dasharray="4 3"/>
  <text x="100" y="48" font-family="Arial" font-size="12" font-weight="bold" fill="#0f172a">A</text>
  <text x="264" y="48" font-family="Arial" font-size="12" font-weight="bold" fill="#0f172a">B</text>
  <text x="265" y="133" font-family="Arial" font-size="12" font-weight="bold" fill="#0f172a">C</text>
  <text x="95" y="133" font-family="Arial" font-size="12" font-weight="bold" fill="#0f172a">D</text>
  <text x="25" y="59" font-family="Arial" font-size="12" fill="#0f172a">3P₀</text>
  <text x="30" y="129" font-family="Arial" font-size="12" fill="#0f172a">P₀</text>
  <text x="102" y="172" font-family="Arial" font-size="12" fill="#0f172a">V₀</text>
  <text x="251" y="172" font-family="Arial" font-size="12" fill="#0f172a">3V₀</text>
  <text x="295" y="176" font-family="Arial" font-size="12" font-weight="bold" fill="#0f172a">V →</text>
  <text x="18" y="28" font-family="Arial" font-size="12" font-weight="bold" fill="#0f172a">P ↑</text>
</svg>`);

export function createSampleMainsPaper(): ExamPaper {
  return {
    id: "sample-jee-mains-demo",
    title: "JEE Main Sample Preview (NTA Pattern)",
    pattern: "mains",
    durationMinutes: 180,
    createdAt: new Date().toISOString(),
    isSample: true,
    paperLabel: "Paper 1 · Shift 1",
    sections: [
      {
        id: "m-math-a",
        subject: "Mathematics",
        name: "Mathematics Section A",
        shortName: "Section A",
        type: "single_correct",
        marking: { correct: 4, incorrect: 1, unattempted: 0 },
      },
      {
        id: "m-math-b",
        subject: "Mathematics",
        name: "Mathematics Section B",
        shortName: "Section B",
        type: "numerical",
        marking: { correct: 4, incorrect: 1, unattempted: 0, numericalTolerance: 0.01 },
      },
      {
        id: "m-phy-a",
        subject: "Physics",
        name: "Physics Section A",
        shortName: "Section A",
        type: "single_correct",
        marking: { correct: 4, incorrect: 1, unattempted: 0 },
      },
      {
        id: "m-phy-b",
        subject: "Physics",
        name: "Physics Section B",
        shortName: "Section B",
        type: "numerical",
        marking: { correct: 4, incorrect: 1, unattempted: 0, numericalTolerance: 0.01 },
      },
      {
        id: "m-chem-a",
        subject: "Chemistry",
        name: "Chemistry Section A",
        shortName: "Section A",
        type: "single_correct",
        marking: { correct: 4, incorrect: 1, unattempted: 0 },
      },
      {
        id: "m-chem-b",
        subject: "Chemistry",
        name: "Chemistry Section B",
        shortName: "Section B",
        type: "numerical",
        marking: { correct: 4, incorrect: 1, unattempted: 0, numericalTolerance: 0.01 },
      },
    ],
    questions: [
      {
        id: "mq-1",
        questionNumber: 1,
        subject: "Mathematics",
        sectionId: "m-math-a",
        type: "single_correct",
        text: "The value of the definite integral $$I = \\int_{0}^{\\pi/2} \\frac{\\sin^{3/2} x}{\\sin^{3/2} x + \\cos^{3/2} x}\\,dx$$ is equal to:",
        options: [
          { label: "A", text: "$\\frac{\\pi}{2}$" },
          { label: "B", text: "$\\frac{\\pi}{4}$" },
          { label: "C", text: "$\\frac{\\pi}{3}$" },
          { label: "D", text: "$\\pi$" },
        ],
        correctOptions: ["B"],
        explanation: "Using King's property $f(a+b-x)$, $2I = \\int_0^{\\pi/2} 1\\,dx = \\frac{\\pi}{2}$, hence $I = \\frac{\\pi}{4}$.",
        isSample: true,
      },
      {
        id: "mq-2",
        questionNumber: 2,
        subject: "Mathematics",
        sectionId: "m-math-a",
        type: "single_correct",
        text: "If $A = \\begin{pmatrix} 2 & 1 \\\\ 1 & 3 \\end{pmatrix}$, then the value of $\\det(A^2 - 5A + 5I)$ is:",
        options: [
          { label: "A", text: "$0$" },
          { label: "B", text: "$1$" },
          { label: "C", text: "$5$" },
          { label: "D", text: "$-1$" },
        ],
        correctOptions: ["A"],
        explanation: "The characteristic equation of $A$ is $\\lambda^2 - 5\\lambda + 5 = 0$. By Cayley-Hamilton theorem, $A^2 - 5A + 5I = 0$.",
        isSample: true,
      },
      {
        id: "mq-3",
        questionNumber: 3,
        subject: "Mathematics",
        sectionId: "m-math-b",
        type: "numerical",
        text: "Let $\\alpha$ and $\\beta$ be the roots of the quadratic equation $x^2 - 7x + 10 = 0$. Find the value of $\\alpha^2 + \\beta^2$.",
        numericalAnswer: "29",
        explanation: "$\\alpha + \\beta = 7$ and $\\alpha\\beta = 10$. So $\\alpha^2 + \\beta^2 = (\\alpha+\\beta)^2 - 2\\alpha\\beta = 49 - 20 = 29$.",
        isSample: true,
      },
      {
        id: "mq-4",
        questionNumber: 4,
        subject: "Physics",
        sectionId: "m-phy-a",
        type: "single_correct",
        text: "In the circuit shown below, a $12\\,\\mathrm{V}$ ideal battery is connected across resistors $R_1 = 4\\,\\Omega$, $R_2 = 4\\,\\Omega$, and $R_3 = 6\\,\\Omega$. What is the effective resistance of the series combination $R_1$ and $R_2$ placed in parallel with $R_3$?",
        diagramUrl: CIRCUIT_DIAGRAM_SVG,
        options: [
          { label: "A", text: "$3.43\\,\\Omega$" },
          { label: "B", text: "$4.80\\,\\Omega$" },
          { label: "C", text: "$2.40\\,\\Omega$" },
          { label: "D", text: "$14.0\\,\\Omega$" },
        ],
        correctOptions: ["A"],
        explanation: "$R_1 + R_2 = 8\\,\\Omega$. In parallel with $R_3 = 6\\,\\Omega$: $R_{\\mathrm{eq}} = \\frac{8 \\times 6}{8 + 6} = \\frac{48}{14} \\approx 3.43\\,\\Omega$.",
        isSample: true,
      },
      {
        id: "mq-5",
        questionNumber: 5,
        subject: "Physics",
        sectionId: "m-phy-a",
        type: "single_correct",
        text: "A particle executes simple harmonic motion with amplitude $A$ and angular frequency $\\omega$. At what displacement $x$ from the mean position is its kinetic energy equal to its potential energy?",
        options: [
          { label: "A", text: "$\\pm\\frac{A}{2}$" },
          { label: "B", text: "$\\pm\\frac{A}{\\sqrt{2}}$" },
          { label: "C", text: "$\\pm\\frac{\\sqrt{3}A}{2}$" },
          { label: "D", text: "$\\pm\\frac{A}{4}$" },
        ],
        correctOptions: ["B"],
        explanation: "$\\frac{1}{2}m\\omega^2(A^2 - x^2) = \\frac{1}{2}m\\omega^2 x^2 \\Rightarrow x = \\pm\\frac{A}{\\sqrt{2}}$.",
        isSample: true,
      },
      {
        id: "mq-6",
        questionNumber: 6,
        subject: "Physics",
        sectionId: "m-phy-b",
        type: "numerical",
        text: "An ideal monoatomic gas is taken through the clockwise rectangular cycle $ABCDA$ shown in the $P$-$V$ diagram. If $P_0 V_0 = 25\\,\\mathrm{J}$, calculate the net work done (in Joules) by the gas in one complete cycle.",
        diagramUrl: PV_DIAGRAM_SVG,
        numericalAnswer: "100",
        explanation: "Net work equals the enclosed area: $(3P_0 - P_0)(3V_0 - V_0) = 4P_0V_0 = 4 \\times 25 = 100\\,\\mathrm{J}$.",
        isSample: true,
      },
      {
        id: "mq-7",
        questionNumber: 7,
        subject: "Chemistry",
        sectionId: "m-chem-a",
        type: "single_correct",
        text: "Among the following coordination complexes, which one exhibits the highest crystal field splitting energy $\\Delta_o$?",
        options: [
          { label: "A", text: "$[\\mathrm{Co(H_2O)_6}]^{3+}$" },
          { label: "B", text: "$[\\mathrm{Co(NH_3)_6}]^{3+}$" },
          { label: "C", text: "$[\\mathrm{Co(CN)_6}]^{3-}$" },
          { label: "D", text: "$[\\mathrm{CoF_6}]^{3-}$" },
        ],
        correctOptions: ["C"],
        explanation: "According to the spectrochemical series, $\\mathrm{CN}^-$ is the strongest field ligand among those listed.",
        isSample: true,
      },
      {
        id: "mq-8",
        questionNumber: 8,
        subject: "Chemistry",
        sectionId: "m-chem-a",
        type: "single_correct",
        text: "For a first-order reaction, the half-life is $69.3\\,\\mathrm{s}$. The rate constant $k$ (in $\\mathrm{s}^{-1}$) is:",
        options: [
          { label: "A", text: "$0.01\\,\\mathrm{s}^{-1}$" },
          { label: "B", text: "$0.10\\,\\mathrm{s}^{-1}$" },
          { label: "C", text: "$1.00\\,\\mathrm{s}^{-1}$" },
          { label: "D", text: "$0.001\\,\\mathrm{s}^{-1}$" },
        ],
        correctOptions: ["A"],
        explanation: "$k = \\frac{\\ln 2}{t_{1/2}} = \\frac{0.693}{69.3} = 0.01\\,\\mathrm{s}^{-1}$.",
        isSample: true,
      },
      {
        id: "mq-9",
        questionNumber: 9,
        subject: "Chemistry",
        sectionId: "m-chem-b",
        type: "numerical",
        text: "Calculate the pH of a $0.001\\,\\mathrm{M}$ aqueous solution of $\\mathrm{HCl}$ at $298\\,\\mathrm{K}$ assuming complete dissociation.",
        numericalAnswer: "3",
        explanation: "$[\\mathrm{H}^+] = 10^{-3}\\,\\mathrm{M} \\Rightarrow \\mathrm{pH} = -\\log_{10}(10^{-3}) = 3$.",
        isSample: true,
      },
    ],
  };
}

export function createSampleAdvancedPaper(): ExamPaper {
  return {
    id: "sample-jee-adv-demo",
    title: "IIT JEE Advanced Sample Preview (Paper 1)",
    pattern: "advanced",
    durationMinutes: 180,
    createdAt: new Date().toISOString(),
    isSample: true,
    paperLabel: "Paper 1 · Variable Sections",
    sections: [
      {
        id: "a-phy-1",
        subject: "Physics",
        name: "Section 1 (Single Correct)",
        shortName: "Sec 1",
        type: "single_correct",
        marking: { correct: 3, incorrect: 1, unattempted: 0 },
        instructions: "Only ONE option is correct. +3 if correct, −1 if incorrect, 0 otherwise.",
      },
      {
        id: "a-phy-2",
        subject: "Physics",
        name: "Section 2 (One or More Correct)",
        shortName: "Sec 2",
        type: "multiple_correct",
        marking: { correct: 4, incorrect: 2, unattempted: 0, partialMarking: true },
        instructions:
          "ONE OR MORE options may be correct. +4 all correct; +3 if all 4 correct & 3 chosen; +2 if ≥3 correct & 2 chosen; +1 if ≥2 correct & 1 chosen; −2 if any wrong.",
      },
      {
        id: "a-phy-3",
        subject: "Physics",
        name: "Section 3 (Numerical Value)",
        shortName: "Sec 3",
        type: "numerical",
        marking: { correct: 4, incorrect: 0, unattempted: 0, numericalTolerance: 0.01 },
        instructions: "Enter a numerical value rounded to two decimal places. +4 if correct, 0 otherwise.",
      },
      {
        id: "a-chem-1",
        subject: "Chemistry",
        name: "Section 1 (Matrix Match)",
        shortName: "Sec 1",
        type: "matrix_match",
        marking: { correct: 3, incorrect: 1, unattempted: 0 },
        instructions: "Match List-I with List-II and select the correct code.",
      },
      {
        id: "a-math-1",
        subject: "Mathematics",
        name: "Section 1 (Paragraph)",
        shortName: "Sec 1",
        type: "paragraph",
        marking: { correct: 3, incorrect: 1, unattempted: 0 },
        instructions: "Answer the questions based on the comprehension passage provided.",
      },
    ],
    questions: [
      {
        id: "aq-1",
        questionNumber: 1,
        subject: "Physics",
        sectionId: "a-phy-1",
        type: "single_correct",
        text: "A monoatomic ideal gas undergoes the cyclic process $ABCDA$ shown below. The heat absorbed along path $AB$ is:",
        diagramUrl: PV_DIAGRAM_SVG,
        options: [
          { label: "A", text: "$15 P_0 V_0$" },
          { label: "B", text: "$6 P_0 V_0$" },
          { label: "C", text: "$9 P_0 V_0$" },
          { label: "D", text: "$12 P_0 V_0$" },
        ],
        correctOptions: ["A"],
        explanation: "Along isobaric path $AB$, $Q = n C_p \\Delta T = \\frac{5}{2} P \\Delta V = \\frac{5}{2} (3P_0)(2V_0) = 15 P_0 V_0$.",
        isSample: true,
      },
      {
        id: "aq-2",
        questionNumber: 2,
        subject: "Physics",
        sectionId: "a-phy-2",
        type: "multiple_correct",
        text: "For a body moving in a circle of radius $R$ with non-uniform speed $v(t)$, which of the following statement(s) is/are ALWAYS correct?",
        options: [
          { label: "A", text: "Centripetal acceleration has magnitude $\\frac{v^2}{R}$ directed towards the centre." },
          { label: "B", text: "Tangential acceleration is $\\frac{dv}{dt}$ along the tangent." },
          { label: "C", text: "Total acceleration vector is strictly perpendicular to velocity." },
          { label: "D", text: "Net force does work only through its tangential component." },
        ],
        correctOptions: ["A", "B", "D"],
        explanation: "Because speed changes, tangential acceleration is non-zero, so total acceleration is NOT perpendicular to velocity.",
        isSample: true,
      },
      {
        id: "aq-3",
        questionNumber: 3,
        subject: "Physics",
        sectionId: "a-phy-3",
        type: "numerical",
        text: "A thin converging lens of focal length $20\\,\\mathrm{cm}$ forms a real inverted image of the same size as the object. What is the distance (in $\\mathrm{cm}$) between the object and the image?",
        numericalAnswer: "80",
        explanation: "Same-size real image occurs at $u = -2f = -40\\,\\mathrm{cm}$ and $v = +2f = +40\\,\\mathrm{cm}$. Total separation $= 80\\,\\mathrm{cm}$.",
        isSample: true,
      },
      {
        id: "aq-4",
        questionNumber: 4,
        subject: "Chemistry",
        sectionId: "a-chem-1",
        type: "matrix_match",
        text: "Match each molecule/ion in **List-I** with its corresponding molecular geometry in **List-II**:",
        matrixColumns: {
          list1Label: "List-I (Species)",
          list2Label: "List-II (Geometry)",
          list1: ["(P) $\\mathrm{XeF_4}$", "(Q) $\\mathrm{SF_4}$", "(R) $\\mathrm{BF_3}$", "(S) $\\mathrm{ClF_3}$"],
          list2: ["(1) Trigonal planar", "(2) T-shaped", "(3) Square planar", "(4) See-saw"],
        },
        options: [
          { label: "A", text: "P → 3; Q → 4; R → 1; S → 2" },
          { label: "B", text: "P → 4; Q → 3; R → 2; S → 1" },
          { label: "C", text: "P → 3; Q → 1; R → 4; S → 2" },
          { label: "D", text: "P → 2; Q → 4; R → 1; S → 3" },
        ],
        correctOptions: ["A"],
        explanation: "$\\mathrm{XeF_4}$ is square planar, $\\mathrm{SF_4}$ see-saw, $\\mathrm{BF_3}$ trigonal planar, and $\\mathrm{ClF_3}$ T-shaped.",
        isSample: true,
      },
      {
        id: "aq-5",
        questionNumber: 5,
        subject: "Mathematics",
        sectionId: "a-math-1",
        type: "paragraph",
        passageTitle: "Passage for Questions 5 & 6",
        passage:
          "Consider the real-valued function $f(x) = x^3 - 3x^2 + 4$ defined for all $x \\in \\mathbb{R}$. Let $M$ and $m$ denote the local maximum and local minimum values of $f(x)$, respectively.",
        text: "The value of $M - m$ is equal to:",
        options: [
          { label: "A", text: "$2$" },
          { label: "B", text: "$4$" },
          { label: "C", text: "$6$" },
          { label: "D", text: "$8$" },
        ],
        correctOptions: ["B"],
        explanation: "$f'(x) = 3x(x-2) = 0 \\Rightarrow x = 0, 2$. $M = f(0) = 4$, $m = f(2) = 0$, so $M - m = 4$.",
        isSample: true,
      },
      {
        id: "aq-6",
        questionNumber: 6,
        subject: "Mathematics",
        sectionId: "a-math-1",
        type: "paragraph",
        passageTitle: "Passage for Questions 5 & 6",
        passage:
          "Consider the real-valued function $f(x) = x^3 - 3x^2 + 4$ defined for all $x \\in \\mathbb{R}$. Let $M$ and $m$ denote the local maximum and local minimum values of $f(x)$, respectively.",
        text: "The number of distinct real roots of the equation $f(x) = 2$ is:",
        options: [
          { label: "A", text: "$0$" },
          { label: "B", text: "$1$" },
          { label: "C", text: "$2$" },
          { label: "D", text: "$3$" },
        ],
        correctOptions: ["D"],
        explanation: "Since $m = 0 < 2 < 4 = M$, the horizontal line $y = 2$ intersects the cubic curve at 3 distinct points.",
        isSample: true,
      },
    ],
  };
}
