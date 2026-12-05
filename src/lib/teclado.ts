import type { KeyboardEvent } from "react";

export function interceptarEnter(evento: KeyboardEvent<HTMLInputElement>) {
  if (evento.key !== "Enter") return false;
  evento.preventDefault();
  evento.stopPropagation();
  return !evento.nativeEvent.isComposing;
}
