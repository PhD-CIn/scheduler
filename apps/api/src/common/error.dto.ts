export class ErrorDto {
  /** @example 409 */
  statusCode: number;
  /** @example "Conflict" */
  error: string;
  /** @example "O recurso já está reservado nesse horário" */
  message: string;
  /** @example "4bf92f3577b34da6a3ce929d0e0e4736" */
  traceId: string | null;
}
