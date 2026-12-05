
// ========================================
// 1. FIREBASE IMPORTS
// ========================================

import {
    initializeApp
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';

import {
    getFirestore
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

import {
    getAuth
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';


// ========================================
// 2. FIREBASE CONFIGURATION
// ========================================

const firebaseConfig = {
  apiKey: "AIzaSyDR7lb_1LOHLIfanoKYBG4fs9IAQPDXBTM",
  authDomain: "tubig-padala.firebaseapp.com",
  projectId: "tubig-padala",
  storageBucket: "tubig-padala.firebasestorage.app",
  messagingSenderId: "1079484569311",
  appId: "1:1079484569311:web:3a273ec0d617a06164fb6a",
  measurementId: "G-0GEKN2YFH7"
};


// ========================================
// 3. INITIALIZE FIREBASE
// ========================================

const app = initializeApp(firebaseConfig);


// ========================================
// 4. FIREBASE SERVICES
// ========================================

// Connect to Cloud Firestore
export const db = getFirestore(app);


// Connect to Firebase Authentication
export const auth = getAuth(app);
