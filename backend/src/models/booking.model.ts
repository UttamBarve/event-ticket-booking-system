import mongoose, { Schema } from "mongoose";

const eventSnapshotSchema = new Schema(
  {
    eventCode: {
      type: String,
      required: true,
    },

    name: {
      type: String,
      required: true,
    },

    venue: {
      type: String,
      required: true,
    },

    category: {
      type: String,
      required: true,
    },

    dateTime: {
      type: Date,
      required: true,
    },
  },
  {
    _id: false,
  },
);

const bookingSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    event: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
    },

    tickets: {
      type: Number,
      required: true,
      min: 1,
      validate: Number.isSafeInteger,
    },

    ticketPrice: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },

    totalPrice: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },

    eventSnapshot: {
      type: eventSnapshotSchema,
      required: true,
    },

    status: {
      type: String,
      enum: ["confirmed", "cancelled"],
      default: "confirmed",
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

bookingSchema.index({ user: 1, createdAt: -1 });

bookingSchema.index({ event: 1, status: 1 });

export const Booking = mongoose.model("Booking", bookingSchema);
