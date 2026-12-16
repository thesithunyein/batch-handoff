import {Error, Batch} from './types.js';
import {Result, Spec, AssembledTransaction, Client as ContractClient, ClientOptions as ContractClientOptions, MethodOptions, ExternalExecutableRef} from '@stellar/stellar-sdk/contract';
import {Address} from '@stellar/stellar-sdk';

export interface Client {
  init(args: { owner: string | Address; operator: string | Address; usdc: string | Address }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  cancel(args: { batch_id: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  execute(args: { batch_id: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
  get_batch(args: { batch_id: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<Batch, Error>>>;
  approve_and_fund(args: { batch_id: bigint; recipients: Array<[string | Address, bigint]>; expires_at: bigint }, options?: MethodOptions): Promise<AssembledTransaction<Result<null, Error>>>;
}

export class Client extends ContractClient {
  constructor(public readonly options: ContractClientOptions) {
    super(
      new Spec(["AAAAAQAAAAAAAAAAAAAABUJhdGNoAAAAAAAABAAAAAAAAAAKZXhwaXJlc19hdAAAAAAABgAAAAAAAAAKcmVjaXBpZW50cwAAAAAD6gAAA+0AAAACAAAAEwAAAAsAAAAAAAAABnN0YXR1cwAAAAAH0AAAAAZTdGF0dXMAAAAAAAAAAAAFdG90YWwAAAAAAAAL", "AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAACQAAAAAAAAAPQWxyZWFkeUV4ZWN1dGVkAAAAAAEAAAAAAAAACUNhbmNlbGxlZAAAAAAAAAIAAAAAAAAAB0V4cGlyZWQAAAAAAwAAAAAAAAAMVW5hdXRob3JpemVkAAAABAAAAAAAAAAQRHVwbGljYXRlQmF0Y2hJZAAAAAUAAAAAAAAACE5vdEZvdW5kAAAABgAAAAAAAAARVG9vTWFueVJlY2lwaWVudHMAAAAAAAAHAAAAAAAAAA1JbnZhbGlkQW1vdW50AAAAAAAACAAAAAAAAAAQSW52YWxpZFJlY2lwaWVudAAAAAk=", "AAAAAgAAAAAAAAAAAAAABlN0YXR1cwAAAAAABAAAAAAAAAAAAAAAB1BlbmRpbmcAAAAAAAAAAAAAAAAIRXhlY3V0ZWQAAAAAAAAAAAAAAAlDYW5jZWxsZWQAAAAAAAAAAAAAAAAAAAdFeHBpcmVkAA==", "AAAAAAAAAAAAAAAEaW5pdAAAAAMAAAAAAAAABW93bmVyAAAAAAAAEwAAAAAAAAAIb3BlcmF0b3IAAAATAAAAAAAAAAR1c2RjAAAAEwAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=", "AAAAAAAAAAAAAAAGY2FuY2VsAAAAAAABAAAAAAAAAAhiYXRjaF9pZAAAAAYAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAAAAAAAHZXhlY3V0ZQAAAAABAAAAAAAAAAhiYXRjaF9pZAAAAAYAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA", "AAAAAAAAAAAAAAAJZ2V0X2JhdGNoAAAAAAAAAQAAAAAAAAAIYmF0Y2hfaWQAAAAGAAAAAQAAA+kAAAfQAAAABUJhdGNoAAAAAAAH0AAAAAVFcnJvcgAAAA==", "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAMAAAAAAAAABW93bmVyAAAAAAAAEwAAAAAAAAAIb3BlcmF0b3IAAAATAAAAAAAAAAR1c2RjAAAAEwAAAAA=", "AAAAAAAAAAAAAAAQYXBwcm92ZV9hbmRfZnVuZAAAAAMAAAAAAAAACGJhdGNoX2lkAAAABgAAAAAAAAAKcmVjaXBpZW50cwAAAAAD6gAAA+0AAAACAAAAEwAAAAsAAAAAAAAACmV4cGlyZXNfYXQAAAAAAAYAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA"]),
      options
    );
  }

   static deploy<T = Client>(args: { owner: string | Address; operator: string | Address; usdc: string | Address }, options: MethodOptions & Omit<ContractClientOptions, 'contractId'> & { salt?: Uint8Array; address?: string; } & ({ wasmHash: Uint8Array | string; format?: "hex" | "base64"; externalRef?: never; } | { externalRef: ExternalExecutableRef; wasmHash?: never; format?: never; })): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(args, options);
  }
  public readonly fromJson = {
    init : this.txFromJson<Result<null, Error>>,  cancel : this.txFromJson<Result<null, Error>>,  execute : this.txFromJson<Result<null, Error>>,  get_batch : this.txFromJson<Result<Batch, Error>>,  approve_and_fund : this.txFromJson<Result<null, Error>>
  };

  /** @deprecated Use fromJson instead. */
  public readonly fromJSON = this.fromJson;

}