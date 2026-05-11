import { PDFValidator } from './validators/pdf-validator';
import { UniquenessValidator } from './validators/uniqueness-validator';
import { AIDisclosureValidator } from './validators/ai-disclosure-validator';
import { ThumbnailValidator } from './validators/thumbnail-validator';
import { MetadataValidator } from './validators/metadata-validator';
import { DecisionEngine } from './services/decision-engine';
import type {
  ReviewResult,
  ValidationResult,
  BookPackage,
} from './types/result';

export {
  PDFValidator,
  UniquenessValidator,
  AIDisclosureValidator,
  ThumbnailValidator,
  MetadataValidator,
  DecisionEngine,
  type ReviewResult,
  type ValidationResult,
  type BookPackage,
} from './types/result';

export class QualityReviewer {
  private pdfValidator = new PDFValidator();
  private uniquenessValidator = new UniquenessValidator();
  private aiDisclosureValidator = new AIDisclosureValidator();
  private thumbnailValidator = new ThumbnailValidator();
  private metadataValidator = new MetadataValidator();
  private decisionEngine = new DecisionEngine();

  async validate(package_: BookPackage): Promise<ReviewResult> {
    const results: ValidationResult = {};

    results.pdf = await this.pdfValidator.validate(package_.pdfPath, {
      expectedTrimSize: package_.metadata.expectedTrimSize,
      expectedPageCount: package_.metadata.expectedPageCount,
    });

    results.uniqueness = await this.uniquenessValidator.validate(
      package_.pdfPath,
      package_.id
    );

    results.aiDisclosure = this.aiDisclosureValidator.validate({
      aiGeneratedText: package_.metadata.aiGeneratedText,
      aiGeneratedImages: package_.metadata.aiGeneratedImages,
      aiGeneratedTranslation: package_.metadata.aiGeneratedTranslation,
    });

    if (package_.coverPath) {
      results.thumbnail = await this.thumbnailValidator.validate(package_.coverPath);
    }

    results.metadata = this.metadataValidator.validate({
      title: package_.metadata.title,
      subtitle: package_.metadata.subtitle,
      description: package_.metadata.description,
      bullet1: package_.metadata.bullet1,
      bullet2: package_.metadata.bullet2,
      bullet3: package_.metadata.bullet3,
      bullet4: package_.metadata.bullet4,
      bullet5: package_.metadata.bullet5,
      backendKeywords: package_.metadata.backendKeywords,
      categories: package_.metadata.categories,
    });

    return this.decisionEngine.decide(package_.id, results);
  }

  async validateManuscript(
    pdfPath: string,
    bookId: string,
    config: { expectedTrimSize: string; expectedPageCount: number }
  ): Promise<ReviewResult> {
    const results: ValidationResult = {};

    results.pdf = await this.pdfValidator.validate(pdfPath, config);
    results.uniqueness = await this.uniquenessValidator.validate(pdfPath, bookId);

    return this.decisionEngine.decide(bookId, results);
  }

  generateReport(result: ReviewResult): string {
    return this.decisionEngine.generateReport(result);
  }
}

export default QualityReviewer;