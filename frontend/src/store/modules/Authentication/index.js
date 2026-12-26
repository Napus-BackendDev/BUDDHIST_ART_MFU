import Service from "../../../service/api.js";
import router from "../../../router/index.js";
import store from "@/store/store";

const safeRedirect = () => {
    const value = router.currentRoute.value.query && router.currentRoute.value.query.redirect;
    return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')
        ? value
        : null;
};

import { firstAllowedAdminRoute, hasAdminAccess, normalizePermissions } from '@/utils/permissions';

// A sign-out that did not reach the server. Scripts cannot remove the cookie, so the next visit asks again.
const UNFINISHED_SIGN_OUT = 'unfinishedSignOut';

const endOnServer = async sessionId => {
    const finished = () => {
        if (localStorage.getItem(UNFINISHED_SIGN_OUT) === sessionId) localStorage.removeItem(UNFINISHED_SIGN_OUT);
    };
    // Written before the request, because leaving the page cancels a request that is still on its way.
    localStorage.setItem(UNFINISHED_SIGN_OUT, sessionId);
    try {
        await Service.authen('logout', { sessionId });
        finished();
    } catch (error) {
        // 401: that session has already ended, or this browser has signed in again since.
        if (error.response && error.response.status === 401) finished();
        // This browser is signed out either way; the session still expires by itself.
        console.warn('The server did not confirm the sign-out.');
    }
};

const LoginModule = {
    namespaced: true,
    state: {
        showSignInModal: false,
        isSignIn: false,
        userId: null,
        role: null,
        permissions: null,
        postLoginContext: null

    },

    mutations: {
        showSignInModal(state, obj) {
            state.showSignInModal = obj
            state.isSignIn = obj
        },

        isSignIn(state, obj) {
            state.showSignInModal = obj
            state.isSignIn = obj
        },

        userId(state, obj) {
            state.userId = obj
        },

        postLoginContext(state, context) {
            state.postLoginContext = context
        },

        role(state, value) {
            state.role = value;
        },

        permissions(state, value) {
            state.permissions = value;
        },


    },

    actions: {
        /** Forgets the signed-in account in this tab and closes its live connection. The cart stays. */
        clearSession({ commit }) {
            localStorage.removeItem('objs');
            store.commit('sessionId', null);
            commit('showSignInModal', false);
            commit('userId', null);
            commit('role', null);
            commit('permissions', null);
            store.dispatch('realtime/stop');
        },

        /** The only way to sign out: revokes the session on the server and clears everything personal. */
        async logout({ commit, dispatch }) {
            const sessionId = store.state.sessionId;
            dispatch('clearSession');
            commit('postLoginContext', null);
            store.commit('cart/CLEAR_CART');
            store.commit('cart/SET_LAST_ORDER', null);
            store.commit('cart/SET_SHOW_CART', false);
            localStorage.removeItem('cartItems');
            localStorage.removeItem('pendingCheckout');
            if (sessionId) await endOnServer(sessionId);
            window.location.href = '/';
        },

        supportReload({ commit }) {
            try {
                const objs = JSON.parse(localStorage.getItem('objs'));
                // Earlier versions kept the token here, where any script could read it. It no longer works.
                if (objs && (objs.xAccessToken || objs.token)) return localStorage.removeItem('objs');
                const unfinished = localStorage.getItem(UNFINISHED_SIGN_OUT);
                if (unfinished) endOnServer(unfinished);
                if (objs && objs.sessionId) {
                    store.commit('sessionId', objs.sessionId);
                    commit('userId', objs.accounts);
                    commit('role', objs.role || null);
                    commit('permissions', normalizePermissions(objs.permissions, objs.role));
                    let pendingCheckout = null;
                    try {
                        pendingCheckout = JSON.parse(localStorage.getItem('pendingCheckout') || 'null');
                    } catch (error) {
                        localStorage.removeItem('pendingCheckout');
                    }
                    if (pendingCheckout && typeof pendingCheckout.redirect === 'string') {
                        commit('postLoginContext', pendingCheckout);
                        localStorage.removeItem('pendingCheckout');
                    }
                    // store.dispatch('personal/config', {}); 
                }
            } catch (e) {
                console.error("Failed to restore session:", e);
            }
        },


        onGoogleLogin({ commit }, data) {
            store.commit("dialog/loading", true)
            return (data && data.qaEmail ? Service.authen("qa-login", { email: data.qaEmail }) : Service.authen("google-auth", data))
                .then((response) => {
                    store.commit("dialog/loading", false)
                    const user = response.data.data;
                    const role = user.role || 'Customer';
                    const permissions = normalizePermissions(user.permissions, role);

                    // Store user data properly
                    localStorage.setItem('objs', JSON.stringify({
                        sessionId: user.sessionId,
                        accounts: user._id,
                        role: role,
                        permissions: permissions
                    }));

                    store.commit('sessionId', user.sessionId); // Update root store immediately
                    store.commit("auth/showSignInModal", false);
                    store.commit("auth/userId", user._id);
                    store.commit("auth/role", role);
                    store.commit("auth/permissions", permissions);
                    store.dispatch('realtime/start');

                    const postLoginContext = store.getters['auth/postLoginContext'];

                    // Checkout login returns to the artwork page and restores the cart.
                    if (postLoginContext) {
                        const target = postLoginContext.redirect || '/artworks';
                        store.commit('auth/postLoginContext', null);

                        const restoreCart = () => {
                            if (postLoginContext.reopenCart) {
                                store.commit('cart/SET_SHOW_CART', true);
                            }
                        };

                        if (router.currentRoute.value.fullPath !== target) {
                            router.push(target).then(restoreCart).catch(err => {
                                if (err.name === 'NavigationDuplicated') restoreCart();
                                else throw err;
                            });
                        } else {
                            restoreCart();
                        }
                    } else if (router.currentRoute.value.path !== '/payment') {
                        const userRole = (role || 'Customer').toLowerCase();
                        let target = safeRedirect() || '/user';

                        if (!safeRedirect()) {
                            if (hasAdminAccess({ role, permissions })) {
                                target = firstAllowedAdminRoute({ role, permissions });
                            } else if (userRole === 'artist' || userRole === 'evaluator') {
                                target = '/artist/profile';
                            }
                        }

                        if (router.currentRoute.value.path !== target) {
                            router.push(target).catch(err => {
                                if (err.name !== 'NavigationDuplicated') throw err;
                            });
                        }
                    }

                    return response;
                })
                .catch((err) => {
                    store.commit("dialog/loading", false)
                    const dialog = {
                        message: err.response?.data?.message || "Google Authentication Failed. Please ensure your email is registered.",
                        code: "40100",
                        number: "1",
                        status: true
                    }
                    store.commit("dialog/dialog", dialog)
                    throw err;
                });
        },
    },

    getters: {
        showSignInModal(state) {
            return state.showSignInModal;
        },

        isSignIn(state) {
            return state.showSignInModal;
        },

        userId(state) {
            return state.userId;
        },
        role(state) {
            return state.role;
        },
        permissions(state) {
            return state.permissions;
        },
        postLoginContext(state) {
            return state.postLoginContext;
        },
    },
};

export default LoginModule;
