
        // ========================================
        // 1. FIREBASE IMPORTS
        // ========================================

        import { auth, db } from './firebase.js';

        import {
            onAuthStateChanged,
            signOut
        } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

        import {
            doc,
            getDoc,
            setDoc,
            collection,
            getDocs,
            query,
            where
        } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';


        // ========================================
        // 2. GLOBAL VARIABLES
        // ========================================

        const $ = id => document.getElementById(id);

        let userNow = null;


        // ========================================
        // 3. LOGOUT
        // ========================================

        $('logout').onclick = () => {
            signOut(auth)
                .then(() => {
                    location.href = 'index.html';
                })
                .catch(error => {
                    console.error('Logout error:', error);
                });
        };


        // ========================================
        // 4. CHECK USER AUTHENTICATION
        // ========================================

        onAuthStateChanged(auth, async user => {

            // Redirect if no user is logged in
            if (!user) {
                location.href = 'auth.html';
                return;
            }

            userNow = user;

            try {

                // Get the user's profile from Firestore
                const userRef = doc(db, 'users', user.uid);
                const snap = await getDoc(userRef);

                const profile = snap.exists() ? snap.data() : {};

                // Display profile information
                $('profileName').value =
                    profile.name || user.displayName || '';

                $('profileEmail').value =
                    user.email || '';

                $('profilePhone').value =
                    profile.phone || '';

                $('profileAddress').value =
                    profile.address || '';

                $('memberEmail').textContent =
                    user.email || '';

                // Show the member account area
                $('memberLoading').hidden = true;
                $('memberArea').hidden = false;

                // Load the user's order history
                await loadOrders();

            } catch (error) {

                console.error('Account loading error:', error);

                $('memberLoading').textContent =
                    'Unable to load your account. Check Firestore Rules.';

            }

        });


        // ========================================
        // 5. UPDATE PROFILE INFORMATION
        // ========================================

        $('profileForm').addEventListener('submit', async event => {

            event.preventDefault();

            if (!userNow) return;

            try {

                // Save updated profile information
                await setDoc(
                    doc(db, 'users', userNow.uid),
                    {
                        uid: userNow.uid,
                        name: $('profileName').value.trim(),
                        email: userNow.email,
                        phone: $('profilePhone').value.trim(),
                        address: $('profileAddress').value.trim(),
                        role: 'member'
                    },
                    { merge: true }
                );

                $('profileMessage').textContent =
                    'Account settings saved.';

            } catch (error) {

                console.error('Profile update error:', error);

                $('profileMessage').textContent =
                    'Unable to save changes.';

            }

        });


        // ========================================
        // 6. LOAD ORDER HISTORY
        // ========================================

        async function loadOrders() {

            const box = $('myOrders');

            try {

                // Get orders belonging to the logged-in user
                const ordersRef = collection(db, 'orders');

                const ordersQuery = query(
                    ordersRef,
                    where('uid', '==', userNow.uid)
                );

                const snap = await getDocs(ordersQuery);

                // Check if the user has existing orders
                if (snap.empty) {

                    box.textContent =
                        'You have not placed any orders yet.';

                    return;

                }

                // Clear previous order history
                box.replaceChildren();

                // Sort orders from newest to oldest
                const orders = [...snap.docs].sort((a, b) => {

                    const dateA = a.data().createdAt?.seconds || 0;
                    const dateB = b.data().createdAt?.seconds || 0;

                    return dateB - dateA;

                });


                // ========================================
                // 7. DISPLAY EACH ORDER
                // ========================================

                orders.forEach(orderDoc => {

                    const order = orderDoc.data();

                    // Create order card
                    const card = document.createElement('article');
                    card.className = 'card order-history-card';

                    // Order number
                    const heading = document.createElement('h3');

                    heading.textContent =
                        'Order #' + orderDoc.id.slice(0, 8);


                    // Order total and payment method
                    const total = document.createElement('p');

                    total.textContent =
                        `Total: ₱${Number(order.total || 0).toFixed(2)} · ${order.paymentMethod || 'Cash on Delivery'}`;


                    // Order and payment status
                    const status = document.createElement('p');

                    status.textContent =
                        `Order status: ${order.status || 'Pending'} · Payment: ${order.paymentStatus || 'Pending'}`;


                    // Ordered products and quantities
                    const items = document.createElement('small');

                    items.textContent = Object.entries(order.items || {})
                        .map(([key, value]) => {
                            return `${value?.productName || key}: ${value?.quantity || 0} gallon(s)`;
                        })
                        .join(' · ');


                    // Add all elements to the order card
                    card.append(
                        heading,
                        total,
                        status,
                        items
                    );

                    // Display the order card
                    box.append(card);

                });

            } catch (error) {

                console.error('Order history error:', error);

                box.textContent =
                    'Unable to load order history.';

            }

        }
