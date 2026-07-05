const serverOnly = new Proxy(
  {},
  {
    get() {
      throw new Error('server-only shim cannot be accessed on the client.')
    },
  },
)

export default serverOnly
