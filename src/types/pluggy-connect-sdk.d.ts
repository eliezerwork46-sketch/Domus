declare module "pluggy-connect-sdk" {
  export interface PluggyConnectItem {
    id: string;
    connector?: { id: number; name: string };
  }

  export interface PluggyConnectSuccessPayload {
    item?: PluggyConnectItem;
    id?: string;
  }

  export interface PluggyConnectOptions {
    connectToken: string;
    includeSandbox?: boolean;
    onSuccess?: (payload: PluggyConnectSuccessPayload) => void | Promise<void>;
    onError?: (error: { message?: string }) => void;
    onClose?: () => void;
  }

  export class PluggyConnect {
    constructor(options: PluggyConnectOptions);
    init(): Promise<void> | void;
    destroy?(): void;
  }

  export default PluggyConnect;
}
