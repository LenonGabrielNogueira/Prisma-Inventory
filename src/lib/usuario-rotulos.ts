export function rotuloUsuario(usuario: { nome: string | null; clerkId: string }) {
  return usuario.clerkId.startsWith("anonimo_") ? "Usuário removido" : usuario.nome ?? usuario.clerkId;
}
