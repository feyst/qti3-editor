"""Sends WM_DELETE_WINDOW to an X window: what a window manager does when its close button is clicked.

The virtual display has no window manager, and WebDriver's "close window" destroys the window without
asking the app. Usage: python3 -I wmclose.py <window id>, with DISPLAY set.
"""
import ctypes, sys
from ctypes import c_int, c_long, c_ulong, c_void_p

class ClientMessage(ctypes.Structure):
    _fields_ = [('type', c_int), ('serial', c_ulong), ('send_event', c_int), ('display', c_void_p),
                ('window', c_ulong), ('message_type', c_ulong), ('format', c_int), ('data', c_long * 5)]

class XEvent(ctypes.Union):
    _fields_ = [('client', ClientMessage), ('pad', c_long * 24)]

x = ctypes.CDLL('libX11.so.6')
x.XOpenDisplay.restype = c_void_p
x.XInternAtom.restype = c_ulong
x.XInternAtom.argtypes = [c_void_p, ctypes.c_char_p, c_int]
x.XSendEvent.argtypes = [c_void_p, c_ulong, c_int, c_long, ctypes.POINTER(XEvent)]
x.XSync.argtypes = [c_void_p, c_int]
x.XCloseDisplay.argtypes = [c_void_p]
d = x.XOpenDisplay(None)
window = int(sys.argv[1], 16)
ev = XEvent()
ev.client.type = 33  # ClientMessage
ev.client.window = window
ev.client.message_type = x.XInternAtom(d, b'WM_PROTOCOLS', 0)
ev.client.format = 32
ev.client.data[0] = x.XInternAtom(d, b'WM_DELETE_WINDOW', 0)
x.XSendEvent(d, window, 0, 0, ctypes.byref(ev))
# Wait until the server has the event: a client that exits after a mere flush can lose it.
x.XSync(d, 0)
x.XCloseDisplay(d)
