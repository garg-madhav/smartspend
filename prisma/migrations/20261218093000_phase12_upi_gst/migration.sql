-- Phase 12: UPI pay links + GST input credit
ALTER TABLE "User" ADD COLUMN "upiId" TEXT;
ALTER TABLE "Expense" ADD COLUMN "gstPaise" INTEGER;
