import { GoogleAuthProvider, signInWithPopup, type User } from "firebase/auth";
import { getFirebaseAuth } from "../firebase";

export async function signInWithGoogleAccount(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const result = await signInWithPopup(getFirebaseAuth(), provider);
  return result.user;
}
