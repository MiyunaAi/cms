import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyAA8-oH5ZdP3o8XaRD3LjFmOHN7pTmohJ4",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "school-club-management-system.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "school-club-management-system",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "school-club-management-system.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "569855920152",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:569855920152:web:cf0c1baf2327c683e79b6d",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-GMZMXQCJ40"
};

const isFirebaseConfigured = !!firebaseConfig.apiKey;

// Initialize Firebase
let app;
let db: any;
let auth: any;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  auth = getAuth(app);
} else {
  console.warn("Firebase is not configured. Please set the environment variables in AI Studio settings.");
}

export { app, db, auth, isFirebaseConfigured };
