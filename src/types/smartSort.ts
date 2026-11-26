export type SmartSortConfidence =
  | 'high_confidence'
  | 'review_recommended'
  | 'needs_attention';

export type ConflictResolution = 'skip' | 'keep_both' | 'replace';

export interface SmartSortPlanItem {
  trackId: string;
  title: string;
  artist: string;
  album: string;
  sourcePath: string;
  destinationPath: string;
  confidence: SmartSortConfidence;
  hasCollision: boolean;
  warning?: string | null;
  resolution: ConflictResolution;
  selected: boolean;
}

export interface SmartSortPlan {
  targetRoot: string;
  items: SmartSortPlanItem[];
  safeCount: number;
  reviewCount: number;
  attentionCount: number;
  collisionCount: number;
}

export interface SmartSortOperationSummary {
  id: string;
  status: string;
  targetRoot: string;
  totalFiles: number;
  completedFiles: number;
  failedFiles: number;
  createdAt: string;
  completedAt?: string | null;
  errorMessage?: string | null;
}

export interface SpotBackupBundle {
  version: number;
  createdAt: string;
  includesPhysicalAudioFiles: boolean;
  note: string;
}
