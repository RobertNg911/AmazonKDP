export type ReviewDecision = 'GO' | 'NO-GO';

export interface PDFValidationResult {
  isValid: boolean;
  trimSize?: string;
  marginTop?: number;
  marginBottom?: number;
  marginLeft?: number;
  marginRight?: number;
  bleed?: number;
  dpi?: number;
  pageCount?: number;
  errors: string[];
}

export interface UniquenessResult {
  isValid: boolean;
  uniquenessScore: number;
  comparedBooks: string[];
  errors: string[];
}

export interface AIDisclosureResult {
  isValid: boolean;
  isDisclosed: boolean;
  disclosureSource: 'metadata' | 'listing' | 'form';
  errors: string[];
}

export interface ThumbnailResult {
  isValid: boolean;
  isReadable: boolean;
  ocrText?: string;
  confidence: number;
  errors: string[];
}

export interface MetadataResult {
  isValid: boolean;
  titleReadable: boolean;
  titleFleschKincaid?: number;
  bulletCount: number;
  backendBytes: number;
  categories: string[];
  errors: string[];
}

export interface ValidationResult {
  pdf?: PDFValidationResult;
  uniqueness?: UniquenessResult;
  aiDisclosure?: AIDisclosureResult;
  thumbnail?: ThumbnailResult;
  metadata?: MetadataResult;
}

export interface ReviewResult {
  decision: ReviewDecision;
  results: ValidationResult;
  timestamp: string;
  bookId: string;
  recommendations: string[];
}

export interface BookPackage {
  id: string;
  pdfPath: string;
  coverPath?: string;
  metadata: {
    title: string;
    subtitle?: string;
    description?: string;
    bullet1?: string;
    bullet2?: string;
    bullet3?: string;
    bullet4?: string;
    bullet5?: string;
    backendKeywords?: string[];
    categories?: string[];
    aiGeneratedText?: boolean;
    aiGeneratedImages?: boolean;
    aiGeneratedTranslation?: boolean;
    expectedTrimSize: string;
    expectedPageCount: number;
  };
}