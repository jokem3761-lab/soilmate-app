import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAhpfsy3IAsUrh5ZyveTdnyvivxxhT2HLE",
  authDomain: "soilmate-ae58d.firebaseapp.com",
  databaseURL: "https://soilmate-ae58d-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "soilmate-ae58d",
  storageBucket: "soilmate-ae58d.firebasestorage.app",
  messagingSenderId: "449303957051",
  appId: "1:449303957051:web:f1dfb9af5f54a63ba6161e",
  measurementId: "G-96TER0ZL72"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
