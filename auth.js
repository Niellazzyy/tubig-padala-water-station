

// ========================================
// 1. FIREBASE IMPORTS
// ========================================

import { auth, db } from './firebase.js';

import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    onAuthStateChanged,
    updateProfile
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

import {
    doc,
    setDoc,
    serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';


// ========================================
// 2. GLOBAL VARIABLES
// ========================================

const $ = id => document.getElementById(id);

let mode = 'login';
let creatingAccount = false;


// ========================================
// 3. SWITCH LOGIN AND REGISTER MODE
// ========================================

function setMode(next) {

    mode = next;

    // Show the selected form
    $('loginForm').hidden = next !== 'login';
    $('registerForm').hidden = next !== 'register';

    // Update active tab
    $('showLogin').classList.toggle('active', next === 'login');
    $('showRegister').classList.toggle('active', next === 'register');

    // Update page heading
    $('formTitle').textContent =
        next === 'login'
            ? 'Welcome Back'
            : 'Create Your Account';

    // Update introduction text
    $('formIntro').textContent =
        next === 'login'
            ? 'Sign in to place orders and manage your account.'
            : 'Register as a Tubig Padala member.';

    // Clear previous messages
    $('authMessage').textContent = '';

}


// ========================================
// 4. LOGIN AND REGISTER BUTTONS
// ========================================

$('showLogin').onclick = () => {
    setMode('login');
};

$('showRegister').onclick = () => {
    setMode('register');
};


// ========================================
// 5. CHECK USER AUTHENTICATION
// ========================================

onAuthStateChanged(auth, user => {

    // Redirect logged-in users to their account
    if (user && !creatingAccount) {
        location.href = 'member.html';
    }

});


// ========================================
// 6. USER LOGIN
// ========================================

$('loginForm').addEventListener('submit', async event => {

    event.preventDefault();

    const button = event.submitter;

    // Disable button while processing
    button.disabled = true;

    $('authMessage').textContent = 'Signing in...';

    try {

        // Sign in using email and password
        await signInWithEmailAndPassword(
            auth,
            $('loginEmail').value.trim(),
            $('loginPassword').value
        );

    } catch (error) {

        console.error('Login error:', error);

        $('authMessage').textContent =
            'Login failed. Please check your email and password.';

        button.disabled = false;

    }

});


// ========================================
// 7. USER REGISTRATION
// ========================================

$('registerForm').addEventListener('submit', async event => {

    event.preventDefault();

    // Get registration form values
    const name = $('regName').value.trim();
    const email = $('regEmail').value.trim();
    const phone = $('regPhone').value.trim();

    const password = $('regPassword').value;
    const confirmPassword = $('regConfirm').value;

    const button = event.submitter;


    // ========================================
    // 8. VALIDATE PASSWORD
    // ========================================

    if (password !== confirmPassword) {

        $('authMessage').textContent =
            'Passwords do not match.';

        return;

    }


    // ========================================
    // 9. CREATE USER ACCOUNT
    // ========================================

    button.disabled = true;

    creatingAccount = true;

    $('authMessage').textContent =
        'Creating account...';

    try {

        // Create Firebase Authentication account
        const credential = await createUserWithEmailAndPassword(
            auth,
            email,
            password
        );


        // ========================================
        // 10. UPDATE USER PROFILE
        // ========================================

        await updateProfile(credential.user, {
            displayName: name
        });


        // ========================================
        // 11. SAVE USER INFORMATION TO FIRESTORE
        // ========================================

        await setDoc(
            doc(db, 'users', credential.user.uid),
            {
                uid: credential.user.uid,
                name: name,
                email: email,
                phone: phone,
                address: '',
                role: 'member',
                createdAt: serverTimestamp()
            }
        );


        // ========================================
        // 12. REDIRECT TO MEMBER ACCOUNT
        // ========================================

        location.href = 'member.html';


    } catch (error) {

        console.error('Registration error:', error);


        // Display appropriate error message
        if (error.code === 'auth/email-already-in-use') {

            $('authMessage').textContent =
                'This email is already registered.';

        } else if (error.code === 'auth/weak-password') {

            $('authMessage').textContent =
                'Use a password with at least 6 characters.';

        } else {

            $('authMessage').textContent =
                'Unable to create account. Check Firebase setup and Firestore Rules.';

        }


        // Allow another registration attempt
        creatingAccount = false;

        button.disabled = false;

    }

});
