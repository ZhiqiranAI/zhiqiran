const { ensureLogin } = require("./utils/auth");

App({
  globalData: {
    user: null,
  },
  onLaunch() {
    this.ready = ensureLogin()
      .then((session) => {
        this.globalData.user = session.user;
        return session;
      })
      .catch(() => null);
  },
});
