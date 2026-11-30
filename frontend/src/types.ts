// TypeScript mirrors of the Spring Boot entities, enums and request DTOs.

export type UserRole = 'TENANT' | 'ADMIN' | 'LANDLORD'
export type RoomStatus = 'AVAILABLE' | 'RESERVED' | 'OCCUPIED' | 'MAINTENANCE'
export type ReservationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
export type LeaseStatus = 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'TERMINATED'
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED'
export type MaintenanceStatus = 'PENDING' | 'IN_PROGRESS' | 'RESOLVED' | 'CANCELLED'
export type BillStatus = 'UNPAID' | 'PENDING' | 'PAID' | 'CANCELLED'

/** Which login page a sign-in comes from: /login (tenants) or /admin (admins and landlords). */
export type Portal = 'TENANT' | 'STAFF'

export const USER_ROLES: UserRole[] = ['TENANT', 'ADMIN', 'LANDLORD']
export const ROOM_STATUSES: RoomStatus[] = ['AVAILABLE', 'RESERVED', 'OCCUPIED', 'MAINTENANCE']

export interface User {
  id: number
  firstName: string
  lastName: string
  email: string
  contactNumber: string | null
  role: UserRole
}

export interface NewUser {
  firstName: string
  lastName: string
  email: string
  password: string
  contactNumber?: string
  role: UserRole
}

export interface Room {
  id: number
  roomNumber: string
  type: string
  capacity: number
  currentOccupants: number
  monthlyRate: number
  status: RoomStatus
  /** Main photo, e.g. /uploads/rooms/abc.jpg (null if the room has no photos). */
  coverPhotoUrl: string | null
  /** Beds held by approved reservations whose tenant hasn't moved in yet (counted by the backend). */
  heldBeds: number
}

export type RoomInput = Omit<Room, 'id' | 'coverPhotoUrl' | 'heldBeds'>

export interface RoomPhoto {
  id: number
  url: string
  cover: boolean
  uploadedAt: string
}

export interface Reservation {
  id: number
  tenant: User
  room: Room
  reservationDate: string
  status: ReservationStatus
  remarks: string | null
}

export interface Lease {
  id: number
  reservation: Reservation | null
  tenant: User
  room: Room
  startDate: string
  endDate: string | null
  monthlyRent: number
  status: LeaseStatus
}

export interface LeaseRequest {
  reservationId: number
  startDate: string
  endDate: string
}

export interface Payment {
  id: number
  lease: Lease
  /** The month this payment is for (null for payments made before billing existed). */
  bill: BillSummary | null
  tenant: User
  amount: number
  /** When staff confirmed it (null until then). */
  paymentDate: string | null
  /** When the tenant submitted it (null for payments made before this was recorded). */
  submittedAt: string | null
  paymentMethod: string | null
  status: PaymentStatus
  referenceNumber: string | null
  /** A receipt was attached; download it with api.payments.proof(id). */
  hasProof: boolean
}

/** One month of rent for a lease, created automatically with the lease. */
export interface Bill {
  id: number
  lease: Lease
  monthNumber: number
  periodStart: string
  periodEnd: string
  dueDate: string
  amount: number
  status: BillStatus
  /** Unpaid and past its due date (computed by the backend). */
  overdue: boolean
}

/** A bill as embedded in a payment (without its lease). */
export type BillSummary = Omit<Bill, 'lease'>

export interface PaymentRequest {
  billId: number
  paymentMethod: string
  referenceNumber?: string
  /** Receipt screenshot, photo or PDF. Required for every method except Cash. */
  proof?: File
}

export interface MaintenanceRequest {
  id: number
  tenant: User
  room: Room
  title: string
  description: string
  createdAt: string
  resolvedAt: string | null
  status: MaintenanceStatus
}

export interface MaintenanceRequestInput {
  tenantId: number
  roomId: number
  title: string
  description: string
}

/** Sidebar badge numbers for admins and landlords (GET /api/counts/staff). */
export interface StaffCounts {
  pendingReservations: number
  paymentsToConfirm: number
  newMaintenance: number
  overdueBills: number
  leasesReadyForMoveIn: number
}

/** Sidebar badge numbers for a tenant (GET /api/counts/tenant/{id}). */
export interface TenantCounts {
  billsDue: number
}

/** Returned by sign-in and sign-up. The token is sent with every later request. */
export interface AuthResponse {
  token: string
  expiresAt: string
  user: User
}

/** What a user may change about their own account. */
export interface ProfileInput {
  firstName: string
  lastName: string
  contactNumber: string
}
