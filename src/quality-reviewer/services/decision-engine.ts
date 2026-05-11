import type {
  ReviewResult,
  ReviewDecision,
  ValidationResult,
} from '../types/result';

export class DecisionEngine {
  decide(bookId: string, results: ValidationResult): ReviewResult {
    const recommendations: string[] = [];
    let hasBlockingError = false;

    if (results.pdf && !results.pdf.isValid) {
      hasBlockingError = true;
      for (const error of results.pdf.errors) {
        recommendations.push(`PDF: ${error}`);
      }
    }

    if (results.uniqueness && !results.uniqueness.isValid) {
      hasBlockingError = true;
      recommendations.push(
        `Uniqueness: Score ${results.uniqueness.uniquenessScore}% below 30% threshold — add more unique content`
      );
    }

    if (results.aiDisclosure && !results.aiDisclosure.isValid) {
      hasBlockingError = true;
      recommendations.push(
        'AI Disclosure: Set AI disclosure to YES in KDP form (Amazon 2025+ policy)'
      );
    }

    if (results.thumbnail && !results.thumbnail.isValid) {
      hasBlockingError = true;
      recommendations.push(
        'Thumbnail: Cover text must be readable at 100×150px — increase font size/contrast'
      );
    }

    if (results.metadata && !results.metadata.isValid) {
      hasBlockingError = true;
      for (const error of results.metadata.errors) {
        recommendations.push(`Metadata: ${error}`);
      }
    }

    const decision: ReviewDecision = hasBlockingError ? 'NO-GO' : 'GO';

    return {
      decision,
      results,
      timestamp: new Date().toISOString(),
      bookId,
      recommendations,
    };
  }

  generateReport(result: ReviewResult): string {
    const lines = [
      `# Quality Review Report`,
      `**Book ID:** ${result.bookId}`,
      `**Decision:** ${result.decision}`,
      `**Timestamp:** ${result.timestamp}`,
      '',
      '## Validation Results',
      '',
    ];

    if (result.results.pdf) {
      lines.push(`### PDF Validation`);
      lines.push(
        `- Valid: ${result.results.pdf.isValid ? '✅' : '❌'}${result.results.pdf.trimSize ? ` (${result.results.pdf.trimSize})` : ''}`
      );
      if (result.results.pdf.errors.length > 0) {
        lines.push('- Errors:');
        for (const e of result.results.pdf.errors) {
          lines.push(`  - ${e}`);
        }
      }
      lines.push('');
    }

    if (result.results.uniqueness) {
      lines.push(`### Uniqueness Validation`);
      lines.push(
        `- Score: ${result.results.uniqueness.uniquenessScore}%${result.results.uniqueness.isValid ? ' ✅' : ' ❌'}`
      );
      if (result.results.uniqueness.comparedBooks.length > 0) {
        lines.push(
          `- Compared with: ${result.results.uniqueness.comparedBooks.join(', ')}`
        );
      }
      if (result.results.uniqueness.errors.length > 0) {
        lines.push('- Errors:');
        for (const e of result.results.uniqueness.errors) {
          lines.push(`  - ${e}`);
        }
      }
      lines.push('');
    }

    if (result.results.aiDisclosure) {
      lines.push(`### AI Disclosure`);
      lines.push(
        `- Disclosed: ${result.results.aiDisclosure.isDisclosed ? '✅' : '❌'}`
      );
      if (result.results.aiDisclosure.errors.length > 0) {
        lines.push('- Errors:');
        for (const e of result.results.aiDisclosure.errors) {
          lines.push(`  - ${e}`);
        }
      }
      lines.push('');
    }

    if (result.results.thumbnail) {
      lines.push(`### Thumbnail Readability`);
      lines.push(
        `- Readable: ${result.results.thumbnail.isReadable ? '✅' : '❌'}`
      );
      if (result.results.thumbnail.errors.length > 0) {
        lines.push('- Errors:');
        for (const e of result.results.thumbnail.errors) {
          lines.push(`  - ${e}`);
        }
      }
      lines.push('');
    }

    if (result.results.metadata) {
      lines.push(`### Metadata Validation`);
      lines.push(`- Valid: ${result.results.metadata.isValid ? '✅' : '❌'}`);
      lines.push(
        `- Title Readability: ${result.results.metadata.titleReadable ? result.results.metadata.titleFleschKincaid?.toFixed(0) : 'FAIL'}`
      );
      lines.push(`- Bullet Count: ${result.results.metadata.bulletCount}`);
      lines.push(
        `- Backend Bytes: ${result.results.metadata.backendBytes}/${249}`
      );
      if (result.results.metadata.errors.length > 0) {
        lines.push('- Errors:');
        for (const e of result.results.metadata.errors) {
          lines.push(`  - ${e}`);
        }
      }
      lines.push('');
    }

    if (result.recommendations.length > 0) {
      lines.push('## Recommendations');
      for (const rec of result.recommendations) {
        lines.push(`- ${rec}`);
      }
      lines.push('');
    }

    return lines.join('\n');
  }
}