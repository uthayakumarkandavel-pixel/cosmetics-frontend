import { ChangeDetectionStrategy, Component, DestroyRef, inject, linkedSignal, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { finalize, map } from 'rxjs';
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
  private readonly router = inject(Router);
  readonly continuesToCheckout = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((params) => params.get('continue') === 'checkout')),
    { initialValue: false },
  );
  readonly returnProduct = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((params) => params.get('product'))),
    { initialValue: null },
  );
  readonly authState = inject(AuthStateService);
  readonly apiError = inject(ApiErrorService);
  readonly mode = linkedSignal<'login' | 'register'>(() =>
    this.continuesToCheckout() || this.returnProduct() ? 'register' : 'login',
  );
  readonly showPassword = signal(false);
  readonly showConfirmPassword = signal(false);
  readonly notice = signal('');
  readonly addresses = signal<Address[]>([]);
  readonly orders = signal<OrderSummary[]>([]);
  readonly editingAddressId = signal<number | null>(null);
  readonly accountLoading = signal(false);
  readonly cartMergeFailed = signal(false);
  readonly profileSaving = signal(false);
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
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
      email: ['', [Validators.required, Validators.email, Validators.maxLength(180)]],
      phone: ['', [Validators.required, Validators.pattern(/^[6-9]\d{9}$/)]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: this.passwordMatchValidator },
  );
  readonly profileForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    email: ['', [Validators.email, Validators.maxLength(180)]],
    phone: ['', [Validators.pattern(/^[6-9]\d{9}$/)]],
    currentPassword: [''],
  });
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
    if (this.authState.isAuthenticated()) {
      this.initProfileForm();
      this.loadAccountData();
      if (this.continuesToCheckout() || this.returnProduct()) this.continueCheckout();
    }
  }

  setMode(mode: 'login' | 'register'): void {
    this.mode.set(mode);
    this.notice.set('');
  }
  login(): void {
    if (this.accountLoading()) return;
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
    if (this.accountLoading()) return;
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
    this.notice.set('');
    this.accountLoading.set(true);
    this.auth.logout().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.accountLoading.set(false)),
    ).subscribe({
      next: () => {
        this.setMode('login');
        this.profileForm.reset();
        this.addresses.set([]);
        this.orders.set([]);
        this.cartMergeFailed.set(false);
        this.notifications.info('You are signed out.');
        this.cart.refresh().subscribe({ error: () => undefined });
      },
      error: () => this.notice.set('Could not sign out. Check your connection and try again.'),
    });
  }

  saveProfile(): void {
    this.profileForm.markAllAsTouched();
    const customer = this.authState.customer();
    if (!customer || this.profileForm.invalid || this.profileSaving()) return;
    const { name, email, phone, currentPassword } = this.profileForm.getRawValue();
    const changedEmail = email.trim() !== (customer.email ?? '');
    const changedPhone = phone.trim() !== (customer.phone ?? '');
    if ((changedEmail || changedPhone) && !currentPassword) {
      this.notice.set('Enter your current password to change your email or mobile number.');
      return;
    }
    if ((changedEmail && !email.trim()) || (changedPhone && !phone.trim())) {
      this.notice.set('Enter a valid email address and mobile number.');
      return;
    }
    this.notice.set('');
    this.profileSaving.set(true);
    this.customerApi.updateProfile({
      name: name.trim(),
      ...(changedEmail && { email: email.trim() }),
      ...(changedPhone && { phone: phone.trim() }),
      ...((changedEmail || changedPhone) && { currentPassword }),
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        this.profileForm.controls.currentPassword.reset();
        this.profileSaving.set(false);
      }),
    ).subscribe({
      next: (user) => {
        this.authState.updateCustomer(user);
        this.initProfileForm();
        this.notifications.success('Profile updated.');
      },
      error: () => this.notice.set(this.apiError.message() ?? 'Could not update your profile.'),
    });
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
    this.initProfileForm();
    if (!this.continuesToCheckout()) this.loadAccountData();
    this.continueCheckout();
  }

  continueCheckout(): void {
    this.cartMergeFailed.set(false);
    this.notice.set('');
    this.accountLoading.set(true);
    this.cart.mergeGuestCart().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.accountLoading.set(false)),
    ).subscribe({
      next: () => {
        if (this.continuesToCheckout()) void this.router.navigate(['/checkout']);
        else if (this.returnProduct()) void this.router.navigate(['/products', this.returnProduct()]);
      },
      error: () => {
        this.cartMergeFailed.set(true);
        this.notice.set(this.apiError.message() ?? 'Could not transfer your bag. Try again.');
      },
    });
  }

  private initProfileForm(): void {
    const customer = this.authState.customer();
    if (customer) this.profileForm.reset({
      name: customer.name,
      email: customer.email ?? '',
      phone: customer.phone ?? '',
      currentPassword: '',
    });
  }

  private loadAccountData(): void {
    this.loadAddresses();
    const version = this.authState.sessionVersion();
    this.customerApi
      .getOrderHistory()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (orders) => {
          if (version === this.authState.sessionVersion()) this.orders.set(orders);
        },
        error: () => {
          if (version === this.authState.sessionVersion()) this.orders.set([]);
        },
      });
  }

  private loadAddresses(): void {
    const version = this.authState.sessionVersion();
    this.customerApi
      .getAddresses()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (addresses) => {
          if (version === this.authState.sessionVersion()) this.addresses.set(addresses);
        },
        error: () => {
          if (version === this.authState.sessionVersion()) this.addresses.set([]);
        },
      });
  }

  addressFieldInvalid(name: keyof typeof this.addressForm.controls): boolean {
    const control = this.addressForm.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }
}
