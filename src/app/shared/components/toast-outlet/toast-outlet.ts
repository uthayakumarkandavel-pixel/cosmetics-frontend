import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  LucideCircleCheck,
  LucideCircleX,
  LucideInfo,
  LucideTriangle,
  LucideX,
} from '@lucide/angular';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-toast-outlet',
  imports: [LucideCircleCheck, LucideCircleX, LucideInfo, LucideTriangle, LucideX],
  templateUrl: './toast-outlet.html',
  styleUrl: './toast-outlet.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastOutlet {
  readonly notifications = inject(NotificationService);
}
