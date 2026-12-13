export class Fault extends Error {
  constructor(
    public status: number,
    code: string,
  ) {
    super(code);
  }
}
