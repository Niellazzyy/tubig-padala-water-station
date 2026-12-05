
// ==================================================
// 1. FIREBASE IMPORTS
// ==================================================

import { db, auth } from './firebase.js';

import {
    collection,
    addDoc,
    serverTimestamp,
    getDocs,
    query,
    where,
    doc,
    getDoc
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

import {
    onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';


// ==================================================
// 2. GLOBAL VARIABLES
// ==================================================

const $ = id => document.getElementById(id);

const nav = $('mainNav');
const menu = $('menuToggle');

const cartItems = $('cartItems');
const cartTotal = $('cartTotal');
const orderForm = $('orderForm');
const orderMessage = $('orderMessage');
const toast = $('toast');

const prices = {
    mineral: 45,
    purified: 40
};

const names = {
    mineral: 'Mineral Water',
    purified: 'Purified Water'
};

const cart = {
    mineral: 0,
    purified: 0
};

// ==================================================
// RESTORE CART AFTER RETURNING FROM LOGIN
// ==================================================

try {
    const savedCart = JSON.parse(
        sessionStorage.getItem('pendingCart') || '{}'
    );

    Object.keys(savedCart).forEach(product => {
        if (Object.hasOwn(cart, product)) {
            const quantity = Number(savedCart[product]);

            if (Number.isInteger(quantity) && quantity >= 0) {
                cart[product] = quantity;
            }
        }
    });
} catch (error) {
    console.warn('Unable to restore cart:', error);
}

let signedInUser = null;
let memberProfile = {};

sessionStorage.setItem(
    'pendingCart',
    JSON.stringify(cart)
);



// Wait until Firebase has checked the login state.
let resolveAuthReady;

const authReady = new Promise(resolve => {
    resolveAuthReady = resolve;
});


// ==================================================
// 3. NOTIFICATION
// ==================================================

function notify(message) {
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
    }, 2500);
}


// ==================================================
// 4. SHOPPING CART
// ==================================================

function updateCart() {
    cartItems.replaceChildren();

    let total = 0;
    let count = 0;

    Object.keys(cart).forEach(product => {
        const quantity = cart[product];

        if (quantity <= 0) return;

        count += quantity;

        const subtotal = quantity * prices[product];
        total += subtotal;

        const row = document.createElement('div');
        row.className = 'cart-row';

        const productName = document.createElement('span');
        productName.className = 'cart-row-name';
        productName.textContent =
            `${names[product]} · ₱${prices[product]} each`;

        const controls = document.createElement('div');
        controls.className = 'quantity-controls';

        const minus = document.createElement('button');
        minus.type = 'button';
        minus.textContent = '−';
        minus.dataset.action = 'minus';
        minus.dataset.product = product;
        minus.setAttribute('aria-label', `Remove one ${names[product]}`);

        const quantityElement = document.createElement('span');
        quantityElement.textContent = quantity;

        const plus = document.createElement('button');
        plus.type = 'button';
        plus.textContent = '+';
        plus.dataset.action = 'plus';
        plus.dataset.product = product;
        plus.setAttribute('aria-label', `Add one ${names[product]}`);

        controls.append(minus, quantityElement, plus);

        const amount = document.createElement('strong');
        amount.textContent = `₱${subtotal.toFixed(2)}`;

        row.append(productName, controls, amount);
        cartItems.append(row);
    });

    if (count === 0) {
        const emptyMessage = document.createElement('p');
        emptyMessage.className = 'empty';
        emptyMessage.textContent =
            'Your cart is empty. Choose a product first.';

        cartItems.append(emptyMessage);
    }

    cartTotal.textContent = `₱${total.toFixed(2)}`;
    $('cartCount').textContent = count;
}


cartItems.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');

    if (!button) return;

    const product = button.dataset.product;

    if (!Object.hasOwn(cart, product)) return;

    if (button.dataset.action === 'plus') {
        cart[product]++;
    } else {
        cart[product] = Math.max(0, cart[product] - 1);
    }

    updateCart();
});


// ==================================================
// 5. ADD TO ORDER BUTTONS
// ==================================================

function addProductToCart(product) {
    if (!Object.hasOwn(cart, product)) return;

    cart[product]++;
    updateCart();

    notify(`${names[product]} added to order.`);
}


function bindAddButtons() {
    document.querySelectorAll('.add-button').forEach(button => {
        button.addEventListener('click', () => {
            addProductToCart(button.dataset.product);
        });
    });
}

bindAddButtons();


// ==================================================
// 6. LOAD PRODUCTS FROM FIRESTORE
// ==================================================

async function loadProducts() {
    try {
        const productsQuery = query(
            collection(db, 'products'),
            where('active', '==', true)
        );

        const snapshot = await getDocs(productsQuery);

        // Keep the HTML products if Firestore has no active products.
       if (snapshot.empty) {
            return;
}

        const grid = $('productGrid');
        grid.replaceChildren();

        snapshot.forEach(documentSnapshot => {
            const product = documentSnapshot.data();
            const id = documentSnapshot.id;

            const productPrice = Number(product.price);

            if (!Number.isFinite(productPrice) || productPrice < 0) {
                return;
            }

            prices[id] = productPrice;
            names[id] = product.name || 'Water';
            cart[id] = cart[id] || 0;

            const card = document.createElement('article');
            card.className = 'product-card';
            card.dataset.search = (product.name || '').toLowerCase();

            const image = document.createElement('img');
            image.src = product.image || 'download.png';
            image.alt = product.name || 'Water product';

            const content = document.createElement('div');

            const tag = document.createElement('span');
            tag.className = 'tag';
            tag.textContent = 'TUBIG PADALA';

            const heading = document.createElement('h3');
            heading.textContent = product.name || 'Water';

            const description = document.createElement('p');
            description.textContent =
                product.description ||
                'Drinking water for your everyday needs.';

            const price = document.createElement('strong');
            price.className = 'price';
            price.textContent = `₱${productPrice.toFixed(2)} `;

            const unit = document.createElement('small');
            unit.textContent = '/ gallon';
            price.append(unit);

            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'btn primary add-button';
            button.textContent = 'Add to Order';
            button.dataset.product = id;

            button.addEventListener('click', () => {
                addProductToCart(id);
            });

            content.append(tag, heading, description, price, button);
            card.append(image, content);
            grid.append(card);
        });

        updateCart();

    } catch (error) {
        console.error('Product loading error:', error);
        console.warn('Using the default products from HTML.');
        bindAddButtons();
    }
}


// ==================================================
// 7. PANEL NAVIGATION
// ==================================================

const panels = [...document.querySelectorAll('.panel')];

function closeMenu() {
    nav.classList.remove('open');
    menu.setAttribute('aria-expanded', 'false');
}


function showPanel(id, change = true) {
    const target = panels.find(
        panel => panel.dataset.panel === id
    );

    if (!target) return;

    panels.forEach(panel => {
        panel.classList.toggle('active', panel === target);
    });

    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.toggle(
            'active',
            link.dataset.panelLink === id
        );
    });

    closeMenu();

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });

    if (change) {
        history.pushState({ id }, '', `#${id}`);
    }
}


document.querySelectorAll('[data-panel-link]').forEach(link => {
    link.addEventListener('click', event => {
        event.preventDefault();
        showPanel(link.dataset.panelLink);
    });
});


document.querySelectorAll('[data-go-panel]').forEach(button => {
    button.addEventListener('click', () => {
        showPanel(button.dataset.goPanel);
    });
});


window.addEventListener('popstate', () => {
    showPanel(location.hash.slice(1) || 'home', false);
});


const initialPanel = location.hash.slice(1);

showPanel(
    panels.some(panel => panel.dataset.panel === initialPanel)
        ? initialPanel
        : 'home',
    false
);


// ==================================================
// 8. MOBILE MENU
// ==================================================

menu.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('open');

    menu.setAttribute('aria-expanded', String(isOpen));
});


// ==================================================
// 9. CART NAVIGATION
// ==================================================

$('goToCart').addEventListener('click', () => {
    showPanel('products');

    setTimeout(() => {
        orderForm.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });
    }, 150);
});


// ==================================================
// 10. PRODUCT SEARCH
// ==================================================

$('productSearch').addEventListener('input', event => {
    const searchValue = event.target.value.toLowerCase().trim();

    let matchingProducts = 0;

    document.querySelectorAll('.product-card').forEach(card => {
        const productText = (
            card.dataset.search || card.textContent
        ).toLowerCase();

        const matches = productText.includes(searchValue);

        card.hidden = !matches;

        if (matches) matchingProducts++;
    });

    $('noResults').hidden = matchingProducts > 0;
});


// ==================================================
// 11. FAQ SEARCH
// ==================================================

$('faqSearch').addEventListener('input', event => {
    const searchValue = event.target.value.toLowerCase().trim();

    let matchingFAQs = 0;

    document.querySelectorAll('#faqList details').forEach(item => {
        const matches = item.textContent
            .toLowerCase()
            .includes(searchValue);

        item.hidden = !matches;

        if (matches) matchingFAQs++;
    });

    $('faqNoResults').hidden = matchingFAQs > 0;
});


// ==================================================
// 12. FIREBASE AUTHENTICATION
// ==================================================

onAuthStateChanged(auth, async user => {
    signedInUser = user;

    const accountLink = $('accountLink');

    if (user) {
        accountLink.textContent = 'My Account';

        // Your member page file is account.html.
        accountLink.href = 'member.html';

        try {
            const profileSnapshot = await getDoc(
                doc(db, 'users', user.uid)
            );

            memberProfile = profileSnapshot.exists()
                ? profileSnapshot.data()
                : {};

            $('customerName').value =
                memberProfile.name || user.displayName || '';

            $('customerPhone').value =
                memberProfile.phone || '';

            $('customerAddress').value =
                memberProfile.address || '';

        } catch (error) {
            console.error('Member profile loading error:', error);
        }

        // Return the member to checkout after login.
        if (sessionStorage.getItem('returnAfterLogin') === 'checkout') {
            sessionStorage.removeItem('returnAfterLogin');

            showPanel('products', false);

            setTimeout(() => {
                orderForm.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });

                orderMessage.textContent =
                    'You are logged in. You can now place your order.';
                orderMessage.style.color = '#147b5b';
            }, 300);
        }

    } else {
        accountLink.textContent = 'Login / Register';
        accountLink.href = 'auth.html';
        memberProfile = {};
    }

    resolveAuthReady(user);
});


// ==================================================
// 13. CHECKOUT AND ORDER SUBMISSION
// ==================================================

orderForm.addEventListener('submit', async event => {
    event.preventDefault();

    orderMessage.textContent = '';

    const submitButton = $('submitOrder');

    // Wait for Firebase to finish checking the login state.
    await authReady;

    if (!signedInUser) {

    // Save the cart before redirecting to login
    sessionStorage.setItem(
        'pendingCart',
        JSON.stringify(cart)
    );

    // Remember that the customer wants to return to checkout
    sessionStorage.setItem('returnAfterLogin', 'checkout');

    orderMessage.textContent =
        'Please log in or create an account before placing an order.';
    orderMessage.style.color = '#b36b00';

    setTimeout(() => {
        location.href = 'auth.html';
    }, 700);

    return;
}

    const count = Object.values(cart).reduce(
        (sum, quantity) => sum + quantity,
        0
    );

    if (count === 0) {
        orderMessage.textContent =
            'Please add at least one gallon first.';
        orderMessage.style.color = '#b33b3b';
        return;
    }

    const customerName = $('customerName').value.trim();
    const customerPhone = $('customerPhone').value.trim();
    const customerAddress = $('customerAddress').value.trim();

    if (!customerName || !customerPhone || !customerAddress) {
        orderMessage.textContent =
            'Please complete all delivery details.';
        orderMessage.style.color = '#b33b3b';
        return;
    }

    const orderItems = {};
    let total = 0;

    Object.keys(cart).forEach(product => {
        const quantity = Number(cart[product]);

        if (quantity > 0) {
            const unitPrice = Number(prices[product]);

            orderItems[product] = {
                productName: names[product],
                quantity,
                unitPrice
            };

            total += quantity * unitPrice;
        }
    });

    if (!Number.isFinite(total) || total <= 0) {
        orderMessage.textContent =
            'The order total is invalid. Please check your cart.';
        orderMessage.style.color = '#b33b3b';
        return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Saving Order...';

    try {
        const orderData = {
            uid: signedInUser.uid,
            customerName,
            customerPhone,
            customerAddress,
            items: orderItems,
            total,
            paymentMethod: 'Cash on Delivery',
            paymentStatus: 'Pending',
            status: 'Pending',
            createdAt: serverTimestamp()
        };

        const orderReference = await addDoc(
            collection(db, 'orders'),
            orderData
        );

        orderMessage.style.color = '#147b5b';
        orderMessage.textContent =
            `Order received! Reference: ${orderReference.id}. ` +
            `Total: ₱${total.toFixed(2)}. Payment: Cash on Delivery.`;

        Object.keys(cart).forEach(product => {
            cart[product] = 0;
        });

        updateCart();
        orderForm.reset();

        // Keep the signed-in member's saved delivery details.
        $('customerName').value =
            memberProfile.name || signedInUser.displayName || '';

        $('customerPhone').value = memberProfile.phone || '';
        $('customerAddress').value = memberProfile.address || '';

        notify('Your order was successfully saved.');

    } catch (error) {
        console.error('ORDER SAVE ERROR:', error);

        orderMessage.style.color = '#b33b3b';

        if (error.code === 'permission-denied') {
            orderMessage.textContent =
                'Firestore denied the order. Please check your Firestore Rules.';
        } else {
            orderMessage.textContent =
                `Unable to save order (${error.code || 'unknown error'}). Check the browser console.`;
        }

    } finally {
        submitButton.disabled = false;
        submitButton.textContent = 'Place Order →';
    }
});


// ==================================================
// 14. CUSTOMER INQUIRY FORM
// ==================================================

$('inquiryForm').addEventListener('submit', async event => {
    event.preventDefault();

    const button = event.submitter;
    const message = $('inquiryMessage');

    button.disabled = true;
    message.textContent = '';

    try {
        await addDoc(collection(db, 'inquiries'), {
            uid: signedInUser?.uid || null,
            name: $('inquiryName').value.trim(),
            email: $('inquiryEmail').value.trim(),
            message: $('inquiryText').value.trim(),
            status: 'New',
            createdAt: serverTimestamp()
        });

        message.textContent = 'Your inquiry has been sent. Thank you!';
        message.style.color = '#147b5b';

        event.target.reset();

    } catch (error) {
        console.error('INQUIRY SAVE ERROR:', error);

        message.textContent =
            'Unable to send inquiry. Please check your Firestore Rules.';
        message.style.color = '#b33b3b';

    } finally {
        button.disabled = false;
    }
});


// ==================================================
// 15. INITIALIZE WEBSITE
// ==================================================

updateCart();
loadProducts();
