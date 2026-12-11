import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CartService } from '../../../core/services/cart.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { CustomerService } from '../../../core/services/customer.service';
import { StorefrontService } from '../../../core/services/storefront.service';
import { Address, Order, StoreSettings } from '../../../core/models/commerce.models';
import { ApiErrorService } from '../../../core/services/api-error.service';
import { NotificationService } from '../../../core/services/notification.service';

import { ImageFallback } from '../../../shared/directives/image-fallback';

@Component({
  selector: 'app-checkout',
  imports: [ImageFallback, ReactiveFormsModule, RouterLink],
  templateUrl: './checkout.html',
  styleUrls: ['./checkout.scss', './checkout-api.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Checkout {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly customerApi = inject(CustomerService);
  private readonly storefrontApi = inject(StorefrontService);
  readonly cart = inject(CartService);
  readonly authState = inject(AuthStateService);
  readonly apiError = inject(ApiErrorService);
  private readonly notifications = inject(NotificationService);
  readonly settings = signal<StoreSettings | null>(null);
  readonly addresses = signal<Address[]>([]);
  readonly submitting = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly orderRequest = signal<Order | null>(null);
  readonly whatsappUrl = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: ['', [Validators.email]],
    address: ['', [Validators.required, Validators.minLength(8)]],
    city: ['', Validators.required],
    state: ['', Validators.required],
    pinCode: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  constructor() {
    this.storefrontApi
      .getSettings()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (settings) => this.settings.set(settings),
        error: () => undefined,
      });
    if (this.authState.isAuthenticated()) {
      const customer = this.authState.customer();
      this.form.patchValue({
        fullName: customer?.name ?? '',
        email: customer?.email ?? '',
        phone: customer?.phone ?? '',
      });
      this.customerApi
        .getAddresses()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (addresses) => this.addresses.set(addresses),
          error: () => undefined,
        });
    }
  }

  deliveryCost(): number {
    const settings = this.settings();
    if (!settings || this.cart.subtotal() >= settings.freeDeliveryMinimum) return 0;
    return settings.deliveryCharge;
  }

  total(): number {
    return this.cart.subtotal() + this.deliveryCost();
  }

  applyAddress(id: string): void {
    const address = this.addresses().find((item) => String(item.id) === id);
    if (address) this.form.patchValue({ ...address, email: address.email ?? '' });
  }

  applyAddressFromEvent(event: Event): void {
    if (event.target instanceof HTMLSelectElement) this.applyAddress(event.target.value);
  }

  submit(): void {
    if (this.submitting() || this.cart.loading() || this.orderRequest()) return;
    if (!this.authState.isAuthenticated()) {
      void this.router.navigate(['/account'], { queryParams: { continue: 'checkout' } });
      return;
    }
    if (this.form.invalid || !this.cart.items().length) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitError.set(null);
    this.submitting.set(true);
    const popup = window.open('about:blank', '_blank');
    if (popup) popup.opener = null;
    this.customerApi
      .createOrder(this.form.getRawValue(), this.cart.items())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (order) => {
          this.orderRequest.set(order);
          this.notifications.success('Order request prepared. Continue in WhatsApp to send it.');
          if (popup) popup.location.href = order.whatsappUrl;
          this.whatsappUrl.set(order.whatsappUrl);
          this.submitting.set(false);
          this.cart
            .clear()
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              error: () =>
                this.submitError.set(
                  'Your order request was created, but your bag could not be synchronized. Refresh your bag before placing another order.',
                ),
            });
        },
        error: () => {
          popup?.close();
          this.submitError.set(
            this.apiError.message() ?? 'We could not prepare your order. Please try again.',
          );
          this.submitting.set(false);
        },
      });
  }

  fieldInvalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }
}
