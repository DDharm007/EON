declare const process: {
  argv: string[];
  env: Record<string, string | undefined>;
  cwd(): string;
  exit(code?: number): never;
};

interface NodeBuffer extends Uint8Array {
  toString(encoding?: string): string;
}

declare type Buffer = NodeBuffer;

declare const Buffer: {
  concat(list: readonly Uint8Array[]): NodeBuffer;
};

declare module 'node:fs' {
  export interface Dirent {
    name: string;
    isDirectory(): boolean;
    isFile(): boolean;
  }
  export function existsSync(p: string): boolean;
  export function mkdirSync(p: string, options?: { recursive?: boolean }): void;
  export function mkdtempSync(prefix: string): string;
  export function readFileSync(p: string, encoding: 'utf8'): string;
  export function writeFileSync(p: string, data: string, encoding: 'utf8'): void;
  export function appendFileSync(p: string, data: string, encoding: 'utf8'): void;
  export function readdirSync(p: string, options: { withFileTypes: true }): Dirent[];
  export function rmSync(p: string, options?: { recursive?: boolean; force?: boolean }): void;
}

declare module 'node:path' {
  export function join(...paths: string[]): string;
  export function resolve(...paths: string[]): string;
}

declare module 'node:os' {
  export function tmpdir(): string;
}

declare module 'node:net' {
  export interface AddressInfo {
    port: number;
    family: string;
    address: string;
  }
}

declare module 'node:http' {
  import type { AddressInfo } from 'node:net';

  export interface IncomingMessage {
    method?: string;
    url?: string;
    headers: Record<string, string | string[] | undefined>;
    on(event: 'data', cb: (chunk: Uint8Array) => void): void;
    on(event: 'end', cb: () => void): void;
    on(event: 'error', cb: (err: Error) => void): void;
  }

  export interface ServerResponse {
    statusCode: number;
    setHeader(name: string, value: string): void;
    end(chunk?: string): void;
  }

  export interface Server {
    once(event: 'error', cb: (err: Error) => void): void;
    listen(port: number, host: string, cb: () => void): void;
    address(): AddressInfo | string | null;
    close(cb: () => void): void;
  }

  export function createServer(
    handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>,
  ): Server;
}
