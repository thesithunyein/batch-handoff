import {Address} from '@stellar/stellar-sdk';

    /**
 * Struct: Batch
 */
export interface Batch {
  expires_at: bigint;
  recipients: Array<[string, bigint]>;
  status: Status;
  total: bigint;
}

/**
 * Error Enum: Error
 */
export const Error = {
  1 : { message: "AlreadyExecuted" },
  2 : { message: "Cancelled" },
  3 : { message: "Expired" },
  4 : { message: "Unauthorized" },
  5 : { message: "DuplicateBatchId" },
  6 : { message: "NotFound" },
  7 : { message: "TooManyRecipients" },
  8 : { message: "InvalidAmount" },
  9 : { message: "InvalidRecipient" }
}

/**
 * Union: Status
 */
 export type Status =
  { tag: "Pending"; values: void } |
  { tag: "Executed"; values: void } |
  { tag: "Cancelled"; values: void } |
  { tag: "Expired"; values: void };
