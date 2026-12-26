export function analyze(papers: Array<{subject:string;date:string;name:string;questions:unknown[]}>,subject:string): Array<{name:string;lost:number;count:number;max:number;got:number;items:unknown[]}>;
export function validate<T>(paper:T): T;
export function round(n:number): number;
export function today():string;
export function validDate(date:unknown):boolean;
export function example(): unknown[];
