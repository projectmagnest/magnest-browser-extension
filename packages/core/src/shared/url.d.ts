// core compiles without DOM types, so it cannot touch browser APIs by accident. The WHATWG URL parser is the one
// global it may use: it is the same in browsers, service workers and Node. Only the members core needs.
declare global {
  class URL {
    constructor(url: string);
    readonly hostname: string;
    readonly port: string;
    readonly protocol: string;
    readonly pathname: string;
    readonly search: string;
    readonly hash: string;
    readonly username: string;
    readonly password: string;
  }
}

export {};
