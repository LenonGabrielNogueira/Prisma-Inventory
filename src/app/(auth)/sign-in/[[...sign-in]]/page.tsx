import { SignIn } from "@clerk/nextjs";
import { SeletorIdioma } from "@/components/layout/seletor-idioma";
export default function Entrar() {
  return (
    <main className="relative flex min-h-screen items-center justify-center p-4">
      <div className="absolute right-4 top-4"><SeletorIdioma /></div>
      <SignIn fallbackRedirectUrl="/dashboard" signUpUrl="/sign-up" />
    </main>
  );
}
