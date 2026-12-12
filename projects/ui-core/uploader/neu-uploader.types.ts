export type NeuUploaderSize = 'sm' | 'md' | 'lg';
export type NeuUploaderFileStatus = 'idle' | 'paused' | 'uploading' | 'success' | 'error';

export type NeuUploaderErrorCode =
  'accept' | 'max-file-size' | 'max-files' | 'duplicate' | 'empty-selection';

/** The transport must acknowledge the given byte range before resolving.
 * Replaying the same offset after a network interruption must be idempotent.
 */
export interface NeuUploadChunk {
  readonly file: File;
  readonly offset: number;
  readonly data: Blob;
  readonly last: boolean;
  readonly signal: AbortSignal;
}

export type NeuChunkTransport = (chunk: NeuUploadChunk) => Promise<void>;

export interface NeuUploaderError {
  code: NeuUploaderErrorCode;
  message: string;
  file?: File;
}

export interface NeuUploaderFileItem {
  id: string;
  file: File;
  name: string;
  size: number;
  type: string;
  progress: number | null;
  status: NeuUploaderFileStatus;
  error?: string;
}
