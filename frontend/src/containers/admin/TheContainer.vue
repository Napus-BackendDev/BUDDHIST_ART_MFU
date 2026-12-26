<template>
  <div class="c-app" :class="{ 'c-dark-theme': $store.state.darkMode }">
    <TheSidebar/>
    <CWrapper>
      <TheHeader/>
      <div class="c-body">
        <main class="c-main">
          <CContainer fluid>
            <router-view v-slot="{ Component }">
              <transition name="fade">
                <component :is="Component" />
              </transition>
            </router-view>
          </CContainer>
        </main>
        <TheFooter/>
      </div>

    </CWrapper>
    <CenterLoading/>
    <SignIn/>

  </div>
</template>

<script>
import TheSidebar from './TheSidebar'
import TheHeader from './TheHeader'
import TheFooter from './TheFooter'
import {mapGetters} from "vuex";
import store from "@/store/store";
//
import { io } from "socket.io-client";
import DialogMessage from "@/projects/components/dialog/DialogMessage.vue";
import CenterLoading from "@/projects/components/dialog/CenterLoading.vue";
import SignIn from "@/projects/components/dialog/SignIn.vue";
import { extractRoleTitleEn, firstAllowedAdminRoute, hasTabPermission, normalizePermissions, readSession, saveSessionPermissions } from "@/utils/permissions";

//
export default {
  name: 'TheContainer',
  components: {
    SignIn,
    CenterLoading,
    DialogMessage,
    TheSidebar,
    TheHeader,
    TheFooter
  },

  mounted() {
    this.syncLivePermissions();
    window.addEventListener('session:forbidden', this.onForbidden);

    //
    // socket.on("disconnect", () => {
    //
    // });
  },

  beforeUnmount() {
    window.removeEventListener('session:forbidden', this.onForbidden);
  },

  methods: {
    onForbidden() {
      if (Date.now() - (this.lastPermissionSync || 0) < 10000) return;
      this.lastPermissionSync = Date.now();
      this.syncLivePermissions();
    },
    async syncLivePermissions() {
      try {
        const session = readSession();
        if (!session || !session.sessionId || !session.accounts) return;
        const users = await this.$store.dispatch('user/get', {});
        const me = Array.isArray(users) ? users.find(u => String(u._id) === String(session.accounts)) : null;
        if (!me || !me.role || typeof me.role !== 'object') return;
        const roleName = extractRoleTitleEn(me.role) || session.role;
        const nextPermissions = normalizePermissions(me.role.permissions, roleName);
        this.$store.commit('auth/role', roleName);
        this.$store.commit('auth/permissions', nextPermissions);
        saveSessionPermissions(roleName, nextPermissions);

        const tabRecord = [...this.$route.matched].reverse().find(r => r.meta && r.meta.tab);
        const tab = tabRecord ? tabRecord.meta.tab : null;
        if (tab && !hasTabPermission({ role: roleName, permissions: nextPermissions }, tab, 'view')) {
          const fallback = firstAllowedAdminRoute({ role: roleName, permissions: nextPermissions });
          this.$router.replace(fallback === '/' ? '/forbidden' : fallback).catch(() => {});
        }
      } catch (e) {
        // Ignore transient sync errors; backend RBAC remains authoritative.
      }
    }
  },
  computed: {
    ...mapGetters({
    })
  },

  watch: {

  }

}
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
