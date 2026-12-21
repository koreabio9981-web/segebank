/** API 오류: status(HTTP), code(화면이 구분하는 값), message(사용자에게 보여 줄 문구) */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
