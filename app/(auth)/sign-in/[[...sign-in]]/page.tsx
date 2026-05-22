import { SignIn } from "@clerk/nextjs";

export default function Page() {
  // redirect to home
  //TODO: fix redirect issue after login
  return <SignIn forceRedirectUrl="/" />;
}
