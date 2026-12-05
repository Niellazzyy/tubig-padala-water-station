
// ========================================
// 1. FIREBASE IMPORTS
// ========================================

import { auth, db } from './firebase.js';

import {
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

import {
    collection,
    getDocs,
    doc,
    updateDoc,
    setDoc,
    deleteDoc,
    query,
    orderBy,
    serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';


// ========================================
// 2. GLOBAL VARIABLES
// ========================================

// Add the operator's Firebase Authentication UID here.
// Also configure the same UID in firestore.rules.

const OPERATOR_UIDS = [
    'G1oD7d1i8ef2A8zYsMEvysaHpjH2'
];

const $ = id => document.getElementById(id);

let operator = null;


// ========================================
// 3. HELPER FUNCTIONS
// ========================================

// Check if the logged-in user is an authorized operator
const isOperator = user =>
    !!user && OPERATOR_UIDS.includes(user.uid);


// Prevent HTML injection when displaying database values
const esc = value =>
    String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);


// ========================================
// 4. OPERATOR LOGIN
// ========================================

$('loginForm').addEventListener('submit', async event => {

    event.preventDefault();

    $('loginButton').disabled = true;

    try {

        // Sign in using Firebase Authentication
        await signInWithEmailAndPassword(
            auth,
            $('email').value.trim(),
            $('password').value
        );

    } catch (error) {

        console.error('Login error:', error);

        $('loginMessage').textContent =
            'Login failed or account is not configured.';

    } finally {

        $('loginButton').disabled = false;

    }

});


// ========================================
// 5. CHECK OPERATOR AUTHORIZATION
// ========================================

onAuthStateChanged(auth, async user => {

    operator = user;

    // Show login form if no user is logged in
    if (!user) {

        $('loginCard').hidden = false;
        $('dashboard').hidden = true;
        $('logout').hidden = true;

        return;

    }


    // Check if the logged-in user is an operator
    if (!isOperator(user)) {

        await signOut(auth);

        $('loginMessage').textContent =
            'This account is not an authorized operator. Ask the project owner to configure the operator UID.';

        return;

    }


    // Show the operator dashboard
    $('loginCard').hidden = true;
    $('dashboard').hidden = false;
    $('logout').hidden = false;

    $('welcome').textContent =
        `Signed in as ${user.email}`;

    // Load dashboard information
    await refreshAll();

});


// ========================================
// 6. LOGOUT AND REFRESH BUTTONS
// ========================================

$('logout').onclick = () => {
    signOut(auth);
};

$('refresh').onclick = refreshAll;


// ========================================
// 7. REFRESH ALL DASHBOARD DATA
// ========================================

async function refreshAll() {

    await Promise.all([
        loadOrders(),
        loadProducts(),
        loadInquiries()
    ]);

}


// ========================================
// 8. LOAD CUSTOMER ORDERS
// ========================================

async function loadOrders() {

    const body = $('orders');

    body.innerHTML =
        '<tr><td colspan="5">Loading...</td></tr>';

    try {

        // Get all orders, newest first
        const ordersQuery = query(
            collection(db, 'orders'),
            orderBy('createdAt', 'desc')
        );

        const snap = await getDocs(ordersQuery);

        let pending = 0;
        let sales = 0;

        // Update dashboard statistics
        $('totalOrders').textContent = snap.size;

        body.replaceChildren();

        if (snap.empty) {

            body.innerHTML =
                '<tr><td colspan="5">No orders yet.</td></tr>';

        }


        // ========================================
        // 9. DISPLAY EACH CUSTOMER ORDER
        // ========================================

        snap.forEach(orderDoc => {

            const order = orderDoc.data();

            // Count pending orders
            if (order.status === 'Pending') {
                pending++;
            }

            // Calculate delivered order sales
            if (order.status === 'Delivered') {
                sales += Number(order.total || 0);
            }


            // Get ordered products and quantities
            const items = Object.entries(order.items || {})
                .map(([key, value]) => {

                    return value?.quantity
                        ? `${value.quantity} ${value.productName || key}`
                        : '';

                })
                .filter(Boolean)
                .join(', ') || '—';


            // Create order table row
            const row = document.createElement('tr');

            row.innerHTML = `
                <td>
                    <b>${esc(order.customerName)}</b><br>
                    ${esc(order.customerPhone)}<br>
                    ${esc(order.customerAddress)}
                </td>

                <td>
                    ${esc(items)}
                </td>

                <td>
                    ₱${Number(order.total || 0).toFixed(2)}<br>
                    ${esc(order.paymentMethod || 'Cash on Delivery')}
                </td>

                <td>
                    <select data-status>
                        ${
                            [
                                'Pending',
                                'Confirmed',
                                'Out for Delivery',
                                'Delivered',
                                'Cancelled'
                            ].map(status => `
                                <option ${
                                    status === (order.status || 'Pending')
                                        ? 'selected'
                                        : ''
                                }>
                                    ${status}
                                </option>
                            `).join('')
                        }
                    </select>
                </td>

                <td>
                    ${esc(order.paymentStatus || 'Pending')}<br>

                    <button
                        type="button"
                        data-paid
                        ${order.paymentStatus === 'Paid' ? 'disabled' : ''}
                    >
                        Mark Paid
                    </button>
                </td>
            `;


            // ========================================
            // 10. UPDATE ORDER STATUS
            // ========================================

            row.querySelector('[data-status]').onchange =
                async event => {

                    try {

                        await updateDoc(
                            doc(db, 'orders', orderDoc.id),
                            {
                                status: event.target.value
                            }
                        );

                        $('orderMessage').textContent =
                            'Order status updated.';

                        await loadOrders();

                    } catch (error) {

                        $('orderMessage').textContent =
                            'Could not update order status.';

                        console.error(error);

                    }

                };


            // ========================================
            // 11. UPDATE PAYMENT STATUS
            // ========================================

            row.querySelector('[data-paid]').onclick =
                async () => {

                    try {

                        await updateDoc(
                            doc(db, 'orders', orderDoc.id),
                            {
                                paymentStatus: 'Paid'
                            }
                        );

                        await loadOrders();

                    } catch (error) {

                        $('orderMessage').textContent =
                            'Could not update payment.';

                        console.error(error);

                    }

                };


            // Add order row to the table
            body.append(row);

        });


        // Display final dashboard statistics
        $('pendingOrders').textContent = pending;

        $('sales').textContent =
            '₱' + sales.toFixed(2);


    } catch (error) {

        console.error('Order loading error:', error);

        body.innerHTML =
            '<tr><td colspan="5">Unable to load orders. Check Firestore Rules.</td></tr>';

    }

}


// ========================================
// 12. ADD OR UPDATE PRODUCTS
// ========================================

$('productForm').addEventListener('submit', async event => {

    event.preventDefault();

    // Get product ID or generate one from its name
    const id = $('productId').value ||
        $('productName').value
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-');


    // Get product information
    const data = {

        name: $('productName').value.trim(),

        price: Number($('productPrice').value),

        image: $('productImage').value.trim() || 'download.png',

        description: $('productDescription').value.trim(),

        active: true,

        updatedAt: serverTimestamp()

    };


    try {

        // Save product information to Firestore
        await setDoc(
            doc(db, 'products', id),
            data,
            { merge: true }
        );

        $('productMessage').textContent =
            'Product saved.';

        // Clear product form
        $('productForm').reset();

        $('productId').value = '';

        // Refresh product list
        await loadProducts();


    } catch (error) {

        console.error('Product saving error:', error);

        $('productMessage').textContent =
            'Could not save product. Check operator permissions.';

    }

});


// ========================================
// 13. CLEAR PRODUCT FORM
// ========================================

$('clearProduct').onclick = () => {

    $('productForm').reset();

};


// ========================================
// 14. LOAD PRODUCTS
// ========================================

async function loadProducts() {

    const box = $('productList');

    try {

        let snap = await getDocs(
            collection(db, 'products')
        );


        // ========================================
        // 15. CREATE DEFAULT PRODUCTS
        // ========================================

        if (snap.empty) {

            // Default Mineral Water
            await setDoc(
                doc(db, 'products', 'mineral'),
                {
                    name: 'Mineral Water',
                    price: 45,
                    image: 'download.png',
                    description: 'Clean and refreshing, perfect pang-araw-araw!',
                    active: true,
                    updatedAt: serverTimestamp()
                }
            );


            // Default Purified Water
            await setDoc(
                doc(db, 'products', 'purified'),
                {
                    name: 'Purified Water',
                    price: 40,
                    image: 'download.png',
                    description: 'Malinis at fresh, swak sa everyday drinking!',
                    active: true,
                    updatedAt: serverTimestamp()
                }
            );


            // Reload products
            snap = await getDocs(
                collection(db, 'products')
            );

        }


        // ========================================
        // 16. DISPLAY PRODUCT LIST
        // ========================================

        box.replaceChildren();

        snap.forEach(productDoc => {

            const product = productDoc.data();

            const row = document.createElement('div');

            row.className = 'operator-product-row';

            row.innerHTML = `
                <span>
                    <b>${esc(product.name)}</b>

                    <small>
                        ₱${Number(product.price || 0).toFixed(2)}
                        / gallon · ${esc(productDoc.id)}
                    </small>
                </span>

                <button type="button" data-edit>
                    Edit
                </button>

                <button type="button" data-delete>
                    Delete
                </button>
            `;


            // ========================================
            // 17. EDIT PRODUCT
            // ========================================

            row.querySelector('[data-edit]').onclick = () => {

                $('productId').value = productDoc.id;

                $('productName').value =
                    product.name || '';

                $('productPrice').value =
                    product.price || '';

                $('productImage').value =
                    product.image || '';

                $('productDescription').value =
                    product.description || '';


                // Scroll to product form
                window.scrollTo({
                    top: document.body.scrollHeight,
                    behavior: 'smooth'
                });

            };


            // ========================================
            // 18. DELETE PRODUCT
            // ========================================

            row.querySelector('[data-delete]').onclick =
                async () => {

                    if (!confirm(`Delete ${product.name}?`)) {
                        return;
                    }

                    try {

                        await deleteDoc(
                            doc(db, 'products', productDoc.id)
                        );

                        await loadProducts();

                    } catch (error) {

                        console.error('Product deletion error:', error);

                        $('productMessage').textContent =
                            'Could not delete product.';

                    }

                };


            // Add product row
            box.append(row);

        });


    } catch (error) {

        console.error('Product loading error:', error);

        box.textContent =
            'Unable to load products.';

    }

}


// ========================================
// 19. LOAD CUSTOMER INQUIRIES
// ========================================

async function loadInquiries() {

    const box = $('inquiries');

    try {

        // Get inquiries, newest first
        const inquiriesQuery = query(
            collection(db, 'inquiries'),
            orderBy('createdAt', 'desc')
        );

        const snap = await getDocs(inquiriesQuery);

        box.replaceChildren();


        // Check if there are inquiries
        if (snap.empty) {

            box.textContent =
                'No inquiries yet.';

            return;

        }


        // ========================================
        // 20. DISPLAY EACH INQUIRY
        // ========================================

        snap.forEach(inquiryDoc => {

            const inquiry = inquiryDoc.data();

            const card = document.createElement('article');

            card.className = 'inquiry-row';

            card.innerHTML = `
                <b>${esc(inquiry.name)}</b>
                · ${esc(inquiry.email)}

                <p>
                    ${esc(inquiry.message)}
                </p>

                <small>
                    Status: ${esc(inquiry.status || 'New')}
                </small>

                <button type="button">
                    Mark Resolved
                </button>
            `;


            // ========================================
            // 21. MARK INQUIRY AS RESOLVED
            // ========================================

            card.querySelector('button').onclick =
                async () => {

                    try {

                        await updateDoc(
                            doc(db, 'inquiries', inquiryDoc.id),
                            {
                                status: 'Resolved'
                            }
                        );

                        await loadInquiries();

                    } catch (error) {

                        console.error('Inquiry update error:', error);

                        $('inquiryMessage').textContent =
                            'Could not update inquiry.';

                    }

                };


            // Add inquiry card
            box.append(card);

        });


    } catch (error) {

        console.error('Inquiry loading error:', error);

        box.textContent =
            'Unable to load inquiries.';

    }

}
