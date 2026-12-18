import { ModelService } from "./modelService";
import { RegexService } from "./regexService";
import { OverlapResolutionService } from "./overlapResolutionService";
import { logger } from "../logger";
import { CONFIG } from "../config";

export class NERService {
  /**
   * Main extraction pipeline with hybrid logic and post-processing
   */
  static async extract(text: string, confidenceThreshold: number = 0.5): Promise<any[]> {
    if (!text || !text.trim()) return [];

    // 0. Normalize Unicode Text (NFKC) and clean
    const normalizedText = RegexService.normalizeText(text);

    try {
      // 1. Run Regex Extraction (Rule-based) independently
      const regexPromise = new Promise<any[]>((resolve) => {
        // Use setImmediate to avoid blocking the event loop immediately
        setImmediate(() => {
          try {
            const entities = RegexService.extract(normalizedText).map(e => ({
              ...e,
              source: 'regex'
            }));
            resolve(entities);
          } catch (err) {
            logger.error("Regex extraction failed", "NERService", err);
            resolve([]);
          }
        });
      });

      // 2. Run Local Model Inference with timeout
      const modelPromise = (async () => {
        try {
          const classifier = await ModelService.getInstance();
          if (!classifier) return [];
          const modelOutput = await classifier(normalizedText, {
            // Keep outside words to locate repeated tokens and preserve boundaries.
            ignore_labels: []
          });

          // Map & Aggregate Model Entities
          let modelEntities = this.aggregateEntities(modelOutput, normalizedText);
          
          // Normalize Model Labels
          return modelEntities.map(e => ({
            ...e,
            label: this.normalizeLabel(e.label),
            source: 'model'
          }));
        } catch (err) {
          logger.error("Model extraction failed", "NERService", err);
          return [];
        }
      })();

      // Inference timeout from config
      const timeoutPromise = new Promise<any[]>((_, reject) => 
        setTimeout(() => reject(new Error("Model inference timeout")), CONFIG.MODEL.INFERENCE_TIMEOUT_MS).unref()
      );

      // Wait for both to complete or timeout
      const [regexEntities, modelEntities] = await Promise.all([
        regexPromise,
        Promise.race([modelPromise, timeoutPromise]).catch(err => {
          logger.warn(`Model timed out or failed: ${err.message}`, "NERService");
          return [];
        })
      ]);

      // 4. Merge & Resolve Overlaps
      let allEntities = [...modelEntities, ...regexEntities];
      
      // Filter by confidence (Model only, Regex is always 1.0)
      allEntities = allEntities.filter(e => e.source === 'regex' || e.confidence >= confidenceThreshold);

      // Resolve Overlaps using dedicated service
      let finalEntities = OverlapResolutionService.resolve(allEntities);

      // 5. Final Validation & Normalization
      finalEntities = finalEntities.filter(e => this.validateEntity(e));

      return finalEntities;

    } catch (err: any) {
      logger.error("Extraction failed critically", "NERService", err);
      // Fallback to regex only if everything fails
      return RegexService.extract(normalizedText).filter(e => this.validateEntity(e));
    }
  }

  /**
   * Normalizes labels to standard set
   */
  private static normalizeLabel(label: string): string {
    const map: Record<string, string> = {
      'PER': 'PER', 'PERSON': 'PER',
      'ORG': 'ORG', 'ORGANIZATION': 'ORG',
      'LOC': 'LOC', 'LOCATION': 'LOC', 'GPE': 'LOC',
      'DATE': 'DATE',
      'TIME': 'TIME',
      'EMAIL': 'EMAIL',
      'PHONE': 'PHONE',
      'MONEY': 'MONEY',
      'DATE_OF_BIRTH': 'DATE_OF_BIRTH',
      'MISC': 'MISC'
    };
    return map[label.toUpperCase()] || label.toUpperCase();
  }

  /**
   * Strict validation rules for entities
   */
  private static validateEntity(entity: any): boolean {
    const text = entity.text.trim();
    if (!text) return false;

    switch (entity.label) {
      case 'TIME':
        // Must contain at least one digit and a separator or AM/PM
        return /[\d\u0966-\u096F\u0CE6-\u0CEF]/.test(text) && /[:\s]/.test(text);
      case 'DATE':
        // Must contain digits
        return /[\d\u0966-\u096F\u0CE6-\u0CEF]/.test(text);
      case 'DATE_OF_BIRTH':
        // Must contain digits and a trigger phrase (handled by engine, but good to check)
        return /[\d\u0966-\u096F\u0CE6-\u0CEF]/.test(text) && /DOB|Birth|Born/i.test(text);
      case 'PHONE':
        // Must have at least 7 digits
        const digits = text.replace(/\D/g, '');
        return digits.length >= 7;
      case 'MONEY':
        // Support expanded set of symbols and codes from MoneyRegexEngine
        return /[$€£₹¥₩₽฿₫₦₱₪₡₴₲₵]|USD|EUR|GBP|INR|JPY|CNY|AUD|CAD|SGD|AED|SAR|ZAR|CHF|lakh|crore/i.test(text);
      case 'EMAIL':
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
      default:
        // Model entities (PER, LOC, ORG) should be at least 2 chars
        return text.length >= 2;
    }
  }

  private static aggregateEntities(tokens: any[], text: string) {
    // Transformers.js 2 returns WordPiece indices but no character offsets.
    // Align every token, including O, before merging neighboring BIO labels.
    const entities: {text:string; label:string; confidence:number; start:number; end:number}[] = [];
    let cursor = 0;
    let previousIndex = -1;
    let pieces = 0;
    for (const token of tokens) {
      const continuation = token.word.startsWith("##");
      const word = token.word.replace(/^##/, "");
      const start = word ? text.indexOf(word, cursor) : -1;
      if (start < 0) {
        pieces = 0;
        continue;
      }
      const end = start + word.length;
      const previous = entities.at(-1);
      const label = token.entity.replace(/^[BI]-/, "");
      const adjacent = previousIndex + 1 === token.index && pieces > 0;
      const extendsWord = continuation && start === cursor;
      const extendsName = token.entity.startsWith("I-") && label === previous?.label
        && !text.slice(cursor, start).trim();
      cursor = end;
      previousIndex = token.index;
      if (previous && adjacent && (extendsWord || extendsName)) {
        // A continuation inherits the first piece's class even if BERT
        // restarts the BIO tag in the middle of the word.
        previous.end = end;
        previous.text = text.slice(previous.start, end);
        const score = label === previous.label ? token.score : 0;
        previous.confidence = (previous.confidence * pieces + score) / (pieces + 1);
        pieces++;
      } else if (label !== "O" && !continuation) {
        entities.push({text: word, label, start, end, confidence: token.score});
        pieces = 1;
      } else {
        pieces = 0;
      }
    }
    return entities;
  }
}
