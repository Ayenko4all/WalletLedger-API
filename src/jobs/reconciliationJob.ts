import { JobContext } from "../../worker/job.types";
import reconciliationService from "../modules/reconciliation/reconciliation.service";

export type ReconciliationJobPayload = Record<string, unknown>;

class ReconciliationJob {
    public async handle(
        _payload: ReconciliationJobPayload,
        _job: JobContext
    ): Promise<void> {
        await reconciliationService.runReconciliation();
    }
}

const reconciliationJob = new ReconciliationJob();

export default reconciliationJob;
