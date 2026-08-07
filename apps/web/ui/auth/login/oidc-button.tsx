import { Button } from "@dub/ui";
import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { useContext } from "react";
import { LoginFormContext } from "./login-form";

export function OidcButton() {
  const searchParams = useSearchParams();
  const next = searchParams?.get("next");
  const { setClickedMethod, clickedMethod, setLastUsedAuthMethod } =
    useContext(LoginFormContext);

  return (
    <Button
      text="Continue with Single Sign-On"
      variant="secondary"
      onClick={() => {
        setClickedMethod("oidc");
        setLastUsedAuthMethod("oidc");
        signIn("oidc", {
          ...(next ? { callbackUrl: next } : {}),
        });
      }}
      loading={clickedMethod === "oidc"}
      disabled={clickedMethod && clickedMethod !== "oidc"}
    />
  );
}
