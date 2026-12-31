
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyA_Cvecs6YV2H3f3n8twhOXBSsv943CNXA",
  authDomain: "meridian-ai-7d55c.firebaseapp.com",
  projectId: "meridian-ai-7d55c",
  storageBucket: "meridian-ai-7d55c.firebasestorage.app",
  messagingSenderId: "288201225450",
  appId: "1:288201225450:web:b162895842719fd24e1393",
  measurementId: "G-8K1YPG8MMF"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;
