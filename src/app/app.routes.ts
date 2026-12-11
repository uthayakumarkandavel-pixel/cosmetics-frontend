import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/customer/layout/customer-layout').then((m) => m.CustomerLayout),
    children: [
      {
        path: '',
        loadComponent: () => import('./features/customer/home/home').then((m) => m.Home),
      },
      {
        path: 'products',
        loadComponent: () =>
          import('./features/customer/products/products').then((m) => m.Products),
      },
      {
        path: 'products/:slug',
        loadComponent: () =>
          import('./features/customer/product-details/product-details').then(
            (m) => m.ProductDetails,
          ),
      },
      {
        path: 'cart',
        loadComponent: () => import('./features/customer/cart/cart').then((m) => m.Cart),
      },
      {
        path: 'checkout',
        loadComponent: () =>
          import('./features/customer/checkout/checkout').then((m) => m.Checkout),
      },
      {
        path: 'account',
        loadComponent: () => import('./features/customer/account/account').then((m) => m.Account),
      },
      { path: '**', redirectTo: '' },
    ],
  },
];
