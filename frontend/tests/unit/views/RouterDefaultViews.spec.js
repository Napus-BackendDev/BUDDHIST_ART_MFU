import router from '@/router'

// resolve() names the route of an address. A visitor also follows its redirect.
const match = to => {
  const route = router.resolve(to)
  const { redirect } = route.matched[route.matched.length - 1]
  return redirect ? match({ query: route.query, hash: route.hash, ...(typeof redirect === 'string' ? { path: redirect } : redirect) }) : route
}

test('bill redirects to the payment confirmation with a real query parameter', () => {
  const route = match('/bill')
  expect(route.name).toBe('Payment')
  expect(route.path).toBe('/payment')
  expect(route.query.step).toBe('3')
})

test.each([['Users', 'Home', '/'], ['Admin', 'Overview', '/admin']])('named container %s renders its default page', (name, page, path) => {
  const route = match({ name, query: { qa: 'preserved' }, hash: '#section' })
  expect(route.path).toBe(path)
  expect(route.name).toBe(page)
  expect(route.matched).toHaveLength(2)
  expect(route.query).toEqual({ qa: 'preserved' })
  expect(route.hash).toBe('#section')
})

test('named not-found route renders its message inside the public container', () => {
  const route = match({ name: 'NotFound', params: { pathMatch: ['qa-missing-page'] } })
  expect(route.path).toBe('/qa-missing-page')
  expect(route.matched).toHaveLength(2)
  expect(route.matched[1].components.default).toBeDefined()
})

test('path navigation still resolves default pages, protected children and fallback', () => {
  expect(match('/').name).toBe('Home')
  expect(match('/admin').name).toBe('Overview')
  const orders = match('/admin/orders')
  expect(orders.name).toBe('OrdersAdmin')
  expect(orders.matched.some(record => record.meta.requiresAuth && (record.meta.requiresAdminAccess || (record.meta.roles || []).includes('admin')))).toBe(true)
  expect(match('/qa-missing-page').matched).toHaveLength(2)
})
