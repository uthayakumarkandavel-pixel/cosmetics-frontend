import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { LucideEye, LucideEyeOff } from '@lucide/angular';
import { Address, OrderSummary } from '../../../core/models/commerce.models';
import { ApiErrorService } from '../../../core/services/api-error.service';
import { AuthService } from '../../../core/services/auth.service';
import { AuthStateService } from '../../../core/services/auth-state.service';
import { CartService } from '../../../core/services/cart.service';
import { CustomerService } from '../../../core/services/customer.service';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-account',
  imports: [ReactiveFormsModule, DatePipe, LucideEye, LucideEyeOff],
  templateUrl: './account.html',
  styleUrls: ['./account.scss', './account-dashboard.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Account {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService);
  private readonly customerApi = inject(CustomerService);
  private readonly cart = inject(CartService);
  private readonly notifications = inject(NotificationService);
  readonly authState = inject(AuthStateService);
  readonly apiError = inject(ApiErrorService);
  readonly mode = signal<'login' | 'register'>('login');
  readonly showPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  readonly notice = signal('');
  readonly addresses = signal<Address[]>([]);
  readonly orders = signal<OrderSummary[]>([]);
  readonly editingAddressId = signal<number | null>(null);
  readonly accountLoading = signal(false);
  readonly addressSaving = signal(false);
  readonly addressActionId = signal<number | null>(null);

  private readonly passwordMatchValidator: ValidatorFn = (
    control: AbstractControl,
  ): ValidationErrors | null => {
    const password = control.get('password')?.value;
    const confirmPassword = control.get('confirmPassword')?.value;
    return password === confirmPassword ? null : { passwordMismatch: true };
  };

  readonly loginForm = this.fb.nonNullable.group({
    identifier: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });
  readonly registerForm = this.fb.nonNullable.group(
    {
      name: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: this.passwordMatchValidator },
  );
  readonly addressForm = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.minLength(2)]],
    phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
    email: ['', Validators.email],
    address: ['', [Validators.required, Validators.minLength(8)]],
    city: ['', Validators.required],
    state: ['', Validators.required],
    pinCode: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    isDefault: [false],
  });

  constructor() {
    if (this.authState.isAuthenticated()) this.loadAccountData();
  }

  setMode(mode: 'login' | 'register'): void {
    this.mode.set(mode);
    this.notice.set('');
  }
  login(): void {
    this.loginForm.markAllAsTouched();
    if (!this.loginForm.valid) return;
    this.accountLoading.set(true);
    const { identifier, password } = this.loginForm.getRawValue();
    this.auth
      .login({ identifier, password })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.onAuthenticated('Signed in successfully.'),
        error: () => {
          this.notice.set(this.apiError.message() ?? 'Unable to sign in. Please try again.');
          this.accountLoading.set(false);
        },
      });
  }

  register(): void {
    this.registerForm.markAllAsTouched();
    if (!this.registerForm.valid) return;
    const { name, email, phone, password } = this.registerForm.getRawValue();
    this.accountLoading.set(true);
    this.auth
      .register({ name, email, phone, password })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.onAuthenticated('Account created successfully.'),
        error: () => {
          this.notice.set(
            this.apiError.message() ?? 'Unable to create the account. Please try again.',
          );
          this.accountLoading.set(false);
        },
      });
  }

  logout(): void {
    this.auth.logout();
    this.setMode('login');
    this.addresses.set([]);
    this.orders.set([]);
    this.notifications.info('You are signed out.');
    this.cart.refresh().subscribe({ error: () => undefined });
  }

  saveAddress(): void {
    this.addressForm.markAllAsTouched();
    if (!this.addressForm.valid) return;
    const payload = this.addressForm.getRawValue();
    const id = this.editingAddressId();
    const request = id
      ? this.customerApi.updateAddress(id, payload)
      : this.customerApi.createAddress(payload);
    this.addressSaving.set(true);
    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.addressSaving.set(false)),
      )
      .subscribe({
        next: () => {
          this.notice.set('');
          this.notifications.success(id ? 'Address updated.' : 'Address saved.');
          this.resetAddressForm();
          this.loadAddresses();
        },
        error: () => this.notice.set(this.apiError.message() ?? 'Unable to save this address.'),
      });
  }

  editAddress(address: Address): void {
    this.editingAddressId.set(address.id);
    this.addressForm.patchValue({
      ...address,
      email: address.email ?? '',
      isDefault: address.isDefault,
    });
  }

  deleteAddress(id: number): void {
    this.addressActionId.set(id);
    this.customerApi
      .deleteAddress(id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.addressActionId.set(null)),
      )
      .subscribe({
        next: () => {
          this.notice.set('');
          this.notifications.success('Address removed.');
          this.loadAddresses();
        },
        error: () => this.notice.set(this.apiError.message() ?? 'Unable to remove this address.'),
      });
  }

  resetAddressForm(): void {
    this.editingAddressId.set(null);
    this.addressForm.reset();
  }

  private onAuthenticated(message: string): void {
    this.loginForm.reset();
    this.registerForm.reset();
    this.showPassword.set(false);
    this.showConfirmPassword.set(false);
    this.notice.set('');
    this.notifications.success(message);
    this.accountLoading.set(false);
    this.cart.mergeGuestCart().subscribe({ error: () => undefined });
    this.loadAccountData();
  }

  private loadAccountData(): void {
    this.loadAddresses();
    this.customerApi
      .getOrderHistory()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (orders) => this.orders.set(orders),
        error: () => this.orders.set([]),
      });
  }

  private loadAddresses(): void {
    this.customerApi
      .getAddresses()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (addresses) => this.addresses.set(addresses),
        error: () => this.addresses.set([]),
      });
  }

  addressFieldInvalid(name: keyof typeof this.addressForm.controls): boolean {
    const control = this.addressForm.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }
}
