export interface JobContext {
    id: string;
    queue: string;
    name: string;
    payload: Record<string, unknown>;
    attempts: number;
    maxAttempts: number;
}

export interface QueuedJob {
    id: string;
}
